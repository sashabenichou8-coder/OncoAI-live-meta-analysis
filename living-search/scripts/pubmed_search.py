#!/usr/bin/env python3
"""
OncoAI living meta-analysis: automated PubMed search.

Runs the literal PubMed search strategy of the protocol (see
docs/SEARCH_STRATEGY.md), retrieves records newly added to PubMed since the
last run, writes them to data/new_hits.json (candidates awaiting screening)
and appends everything to data/archive.json (full history, for dedup).

No API key is required for light use (< 3 requests/second); set an
NCBI_API_KEY repository secret to raise the rate limit.

Usage:
    python living-search/scripts/pubmed_search.py              # weekly, incremental (edat)
    python living-search/scripts/pubmed_search.py --baseline   # first full search since 2010 (pdat)
    python living-search/scripts/pubmed_search.py --since 2025-01-01 --datetype pdat   # one-off backfill
"""

import json
import os
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
STATE_PATH = os.path.join(DATA_DIR, "state.json")
ARCHIVE_PATH = os.path.join(DATA_DIR, "archive.json")
NEW_HITS_PATH = os.path.join(DATA_DIR, "new_hits.json")

EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
API_KEY = os.environ.get("NCBI_API_KEY", "").strip()
TOOL_EMAIL = os.environ.get("NCBI_EMAIL", "")  # optional, NCBI etiquette

# ---------------------------------------------------------------------------
# Literal search strategy — keep identical to docs/SEARCH_STRATEGY.md.
# Do not "clean up" or paraphrase: any change must be dated in the protocol.
# Note: bare "AI"[tiab] is deliberately NOT used (it also means aromatase
# inhibitor in oncology and would flood the search).
# ---------------------------------------------------------------------------

DOMAIN_CANCER = (
    '("Neoplasms"[Mesh] OR Cancer*[Title/Abstract] OR tumor*[Title/Abstract] OR tumour*[Title/Abstract] '
    'OR neoplas*[Title/Abstract] OR malignan*[Title/Abstract] OR carcinom*[Title/Abstract] '
    'OR adenocarcinom*[Title/Abstract] OR sarcom*[Title/Abstract] OR lymphom*[Title/Abstract] '
    'OR leukemi*[Title/Abstract] OR leukaemi*[Title/Abstract] OR myelom*[Title/Abstract] '
    'OR melanom*[Title/Abstract] OR glioma*[Title/Abstract] OR glioblastom*[Title/Abstract] '
    'OR mesotheliom*[Title/Abstract] OR metasta*[Title/Abstract] OR oncolog*[Title/Abstract] '
    'OR adenoma*[Title/Abstract] OR polyp[Title/Abstract] OR polyps[Title/Abstract] OR precancer*[Title/Abstract] '
    'OR "pre-cancer*"[Title/Abstract] OR dysplas*[Title/Abstract] OR NSCLC[Title/Abstract] '
    'OR mammogra*[Title/Abstract] OR colonoscop*[Title/Abstract] OR radiotherap*[Title/Abstract] '
    'OR chemotherap*[Title/Abstract])'
)

DETERMINANT_AI = (
    '("Artificial Intelligence"[Mesh] OR "Diagnosis, Computer-Assisted"[Mesh] '
    'OR "artificial intelligence"[Title/Abstract] OR "machine learning"[Title/Abstract] '
    'OR "deep learning"[Title/Abstract] OR "neural network*"[Title/Abstract] '
    'OR "convolutional"[Title/Abstract] OR "computer-aided detection"[Title/Abstract] '
    'OR "computer-aided diagnosis"[Title/Abstract] OR "computer aided detection"[Title/Abstract] '
    'OR "computer aided diagnosis"[Title/Abstract] OR CADe[Title/Abstract] OR CADx[Title/Abstract] '
    'OR "natural language processing"[Title/Abstract] OR "large language model*"[Title/Abstract] '
    'OR ChatGPT[Title/Abstract] OR "GPT-4"[Title/Abstract] OR GPT4[Title/Abstract] OR "AI-assisted"[Title/Abstract] '
    'OR "AI-based"[Title/Abstract] OR "AI-supported"[Title/Abstract] OR "AI-driven"[Title/Abstract] '
    'OR "AI-guided"[Title/Abstract] OR "AI-enabled"[Title/Abstract] OR "AI-powered"[Title/Abstract] '
    'OR "random forest*"[Title/Abstract] OR "gradient boosting"[Title/Abstract] '
    'OR "support vector machine*"[Title/Abstract] OR radiomic*[Title/Abstract] '
    'OR "auto-segmentation"[Title/Abstract] OR autosegmentation[Title/Abstract] '
    'OR "auto-contour*"[Title/Abstract] OR autocontour*[Title/Abstract] '
    'OR "automated segmentation"[Title/Abstract] OR "automated contour*"[Title/Abstract] '
    'OR "knowledge-based planning"[Title/Abstract] OR "automated planning"[Title/Abstract] '
    'OR "ambient listening"[Title/Abstract] OR "ambient artificial intelligence"[Title/Abstract] '
    'OR "ambient AI"[Title/Abstract] OR "ambient clinical"[Title/Abstract] OR "ambient documentation"[Title/Abstract] '
    'OR scribe[Title/Abstract] OR scribes[Title/Abstract])'
)

DESIGN_RCT = (
    '("Randomized Controlled Trial"[Publication Type] OR "Controlled Clinical Trial"[Publication Type] '
    'OR randomized[Title/Abstract] OR randomised[Title/Abstract] OR randomly[Title/Abstract])'
)

# Humans: the "NOT animals-only" form is used instead of Humans[Filter],
# because Humans[Filter] drops records that are not yet MeSH-indexed — and a
# weekly search on entry date (edat) would never see them again once indexed.
FILTERS = (
    'NOT ("Animals"[Mesh] NOT "Humans"[Mesh]) '
    'AND English[Language]'
)

BASE_QUERY = (
    f'{DOMAIN_CANCER} AND {DETERMINANT_AI} AND {DESIGN_RCT} {FILTERS} '
    'AND ("2010/01/01"[Date - Publication] : "3000"[Date - Publication])'
)

BASELINE_START = "2010-01-01"


def _eutils_params(extra):
    params = dict(extra)
    if API_KEY:
        params["api_key"] = API_KEY
    if TOOL_EMAIL:
        params["email"] = TOOL_EMAIL
    params["tool"] = "oncoai-living-review"
    return params


def _get(url, params, retries=3):
    # POST (not GET): the full query is long and must never be truncated.
    body = urllib.parse.urlencode(_eutils_params(params)).encode("utf-8")
    last_err = None
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(url, data=body, timeout=60) as resp:
                return resp.read()
        except Exception as e:  # noqa: BLE001
            last_err = e
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch {url}: {last_err}")


def load_state():
    if os.path.exists(STATE_PATH):
        with open(STATE_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"last_run": None, "seen_pmids": [], "total_records_identified": 0}


def save_state(state):
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(STATE_PATH, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2, ensure_ascii=False)


def load_json(path, default):
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return default


def save_json(path, data):
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


def normalize_title(title):
    return re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()


def check_query(payload):
    """Stop loudly if PubMed reports a syntax error or a term it could not
    find — a silently mistranslated query would invalidate the review."""
    res = payload.get("esearchresult", {})
    if "ERROR" in res or payload.get("error"):
        raise RuntimeError(f"PubMed error: {res.get('ERROR') or payload.get('error')}")
    errors = res.get("errorlist", {}) or {}
    problems = {k: v for k, v in errors.items() if v}
    if problems:
        raise RuntimeError(f"PubMed could not parse part of the query: {problems}")
    warnings = res.get("warninglist", {}) or {}
    if any(warnings.get(k) for k in warnings):
        print(f"PubMed warnings: {warnings}")
    print(f"PubMed query translation: {res.get('querytranslation', '')[:500]}...")


def esearch_new_pmids(mindate, maxdate, datetype="edat"):
    """Run the literal query, restricted to records added to PubMed (edat)
    or published (pdat) in the given window, depending on datetype."""
    all_ids = []
    retstart = 0
    retmax = 200
    while True:
        raw = _get(
            f"{EUTILS}/esearch.fcgi",
            {
                "db": "pubmed",
                "term": BASE_QUERY,
                "datetype": datetype,
                "mindate": mindate,
                "maxdate": maxdate,
                "retmode": "json",
                "retstart": retstart,
                "retmax": retmax,
                "sort": "most recent",
            },
        )
        payload = json.loads(raw)
        if retstart == 0:
            check_query(payload)
        idlist = payload.get("esearchresult", {}).get("idlist", [])
        all_ids.extend(idlist)
        count = int(payload.get("esearchresult", {}).get("count", 0))
        retstart += retmax
        if retstart >= count or not idlist:
            break
        time.sleep(0.4)
    return all_ids


def efetch_details(pmids):
    """Fetch title/authors/journal/pubdate/abstract/doi for a batch of PMIDs."""
    if not pmids:
        return []
    records = []
    batch_size = 100
    for i in range(0, len(pmids), batch_size):
        batch = pmids[i : i + batch_size]
        raw = _get(
            f"{EUTILS}/efetch.fcgi",
            {
                "db": "pubmed",
                "id": ",".join(batch),
                "retmode": "xml",
                "rettype": "abstract",
            },
        )
        root = ET.fromstring(raw)
        for article in root.findall(".//PubmedArticle"):
            pmid_el = article.find(".//PMID")
            pmid = pmid_el.text if pmid_el is not None else None

            title_el = article.find(".//ArticleTitle")
            title = "".join(title_el.itertext()).strip() if title_el is not None else "(no title)"

            journal_el = article.find(".//Journal/Title")
            journal = journal_el.text if journal_el is not None else ""

            year_el = article.find(".//JournalIssue/PubDate/Year")
            medline_date_el = article.find(".//JournalIssue/PubDate/MedlineDate")
            pubdate = (
                year_el.text
                if year_el is not None
                else (medline_date_el.text if medline_date_el is not None else "")
            )

            authors = []
            for author in article.findall(".//AuthorList/Author"):
                last = author.find("LastName")
                initials = author.find("Initials")
                if last is not None:
                    name = last.text
                    if initials is not None:
                        name += f" {initials.text}"
                    authors.append(name)
            authors_str = ", ".join(authors[:6]) + (" et al." if len(authors) > 6 else "")

            abstract_parts = [
                "".join(el.itertext()) for el in article.findall(".//Abstract/AbstractText")
            ]
            abstract = " ".join(abstract_parts).strip()

            doi = ""
            for el_id in article.findall(".//ArticleIdList/ArticleId"):
                if el_id.attrib.get("IdType") == "doi":
                    doi = el_id.text

            records.append(
                {
                    "pmid": pmid,
                    "doi": doi,
                    "title": title,
                    "authors": authors_str,
                    "journal": journal,
                    "pubdate": pubdate,
                    "abstract": abstract,
                    "source": "PubMed",
                    "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                    "date_added": date.today().isoformat(),
                }
            )
        time.sleep(0.4)
    return records


def dedupe_against_archive(records, archive):
    """Drop anything already present by PMID, DOI, or normalized title."""
    seen_pmids = {r["pmid"] for r in archive if r.get("pmid")}
    seen_dois = {r["doi"].lower() for r in archive if r.get("doi")}
    seen_titles = {normalize_title(r["title"]) for r in archive if r.get("title")}

    fresh = []
    for r in records:
        if r.get("pmid") and r["pmid"] in seen_pmids:
            continue
        if r.get("doi") and r["doi"].lower() in seen_dois:
            continue
        if normalize_title(r["title"]) in seen_titles:
            continue
        fresh.append(r)
        seen_pmids.add(r.get("pmid"))
        if r.get("doi"):
            seen_dois.add(r["doi"].lower())
        seen_titles.add(normalize_title(r["title"]))
    return fresh


def main():
    import argparse

    parser = argparse.ArgumentParser(description="Living meta-analysis PubMed search")
    parser.add_argument(
        "--since",
        default=None,
        help="Override the start date (YYYY-MM-DD). Use for a one-time backfill, "
        "e.g. --since 2025-01-01. If omitted, uses the last run date from state.json "
        "(normal weekly incremental behaviour).",
    )
    parser.add_argument(
        "--datetype",
        default="edat",
        choices=["edat", "pdat"],
        help="edat = date added to PubMed (default, best for catching new hits). "
        "pdat = publication date (use for a one-time backfill, to also catch "
        "records PubMed indexed late under an older publication date).",
    )
    parser.add_argument(
        "--baseline",
        action="store_true",
        help="First full search: from 2010-01-01 on publication date (pdat). "
        "Sets last_run to today so the weekly search continues from there.",
    )
    args = parser.parse_args()
    if args.baseline:
        args.since = BASELINE_START
        args.datetype = "pdat"

    state = load_state()
    archive = load_json(ARCHIVE_PATH, [])

    if not args.since and not state.get("last_run"):
        raise SystemExit(
            "No previous run recorded in data/state.json. Run the baseline first: "
            "python living-search/scripts/pubmed_search.py --baseline"
        )
    mindate = (args.since or state["last_run"]).replace("-", "/")
    maxdate = date.today().isoformat().replace("-", "/")

    print(f"Searching PubMed ({args.datetype}) for records between {mindate} and {maxdate} ...")
    pmids = esearch_new_pmids(mindate, maxdate, datetype=args.datetype)
    print(f"esearch returned {len(pmids)} candidate PMIDs.")

    # Track this run's raw hit count for the PRISMA "records identified"
    # tally, regardless of how many turn out to be duplicates.
    state["total_records_identified"] = state.get("total_records_identified", 0) + len(pmids)

    records = efetch_details(pmids)
    fresh = dedupe_against_archive(records, archive)
    print(f"{len(fresh)} genuinely new record(s) after dedup against the archive.")

    # Merge into archive (full history) and write this run's new hits.
    archive.extend(fresh)
    save_json(ARCHIVE_PATH, archive)

    existing_new_hits = load_json(NEW_HITS_PATH, [])
    # new_hits.json accumulates *unreviewed* candidates across runs; the
    # newspaper front-end (oncoai_times.html) / your screening step is responsible for clearing
    # entries out of it once reviewed.
    combined_new = existing_new_hits + fresh
    save_json(NEW_HITS_PATH, combined_new)

    # Only advance last_run for the normal incremental (edat) mode. A manual
    # --since backfill on pdat shouldn't change what next Monday's regular
    # run considers "already covered". The total_records_identified counter,
    # however, should be saved either way.
    state["unique_records"] = len(archive)
    if args.since is None or args.baseline:
        state["last_run"] = date.today().isoformat()
    save_state(state)

    print("Done.")


if __name__ == "__main__":
    main()
