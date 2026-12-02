# OncoAI Live: living meta-analysis of AI in oncology

Living systematic review and meta-analysis of **randomized controlled trials of artificial intelligence in oncology**: AI-assisted care vs standard care, and AI replacing a human step vs the standard workflow.
Static website for GitHub Pages, a weekly automated PubMed search with shared title/abstract screening, and an R analysis pipeline (metafor, random effects, REML).

French step-by-step guide for clinicians: [LISEZ_MOI.md](LISEZ_MOI.md).

## Structure

```
index.html, trials.html, meta-analysis.html, synthesis.html,
category.html, methods.html, about.html   website pages (shared code in assets/site.css + assets/site.js)
manifest.webmanifest, assets/icon-*.png   iPhone / Android home-screen app
docs/SEARCH_STRATEGY.md            PubMed strategy (generated from the script), draft Embase translation, PICOS, exclusion reasons
data/extraction_template.csv       data-extraction sheet (copy to data/extraction.csv)
data/CODEBOOK.md                   column definitions for the extraction sheet
scripts/run_oncoai.R               meta-analysis: writes figures/ and results/
figures/  results/                 analysis output (forest plots, pooled results, evidence map)
living-search/oncoai_times.html    "The OncoAI Times": screening front page (decisions saved to GitHub)
living-search/data/                archive.json, new_hits.json, decisions.json, state.json, manual_prisma_stats.json
living-search/scripts/             pubmed_search.py, merge_embase.py, import_prior_csv.py, build_search_doc.py
.github/workflows/                 baseline search (once), weekly search (Mondays), R analysis
.nojekyll                          serve files as-is on GitHub Pages (no Jekyll processing)
```

## How it works

1. **Search.** `pubmed_search.py` runs the literal PubMed strategy. The *baseline* workflow is run once (publication date ≥ 2010-01-01); afterwards the *weekly* workflow runs every Monday on records newly added to PubMed. Records are deduplicated (PMID, DOI, normalized title) into `living-search/data/archive.json`; new ones go to `new_hits.json`. Embase is searched manually and merged with `merge_embase.py`.
2. **Screening.** Team members open `living-search/oncoai_times.html`, enter a fine-grained GitHub token (Contents: read & write, this repository only; stored in their own browser) and mark each record *Eligible for full text* or *Exclude*. Decisions are committed to `living-search/data/decisions.json`.
3. **Full text and extraction.** Full-text decisions and exclusion reasons go into `living-search/data/manual_prisma_stats.json`; included trials go into `data/extraction.csv` (one row per trial, see `data/CODEBOOK.md`).
4. **Analysis.** Pushing `data/extraction.csv` triggers the R workflow, which runs `scripts/run_oncoai.R` and commits `figures/` and `results/`.
- AI agents used during the build and what they did: `docs/AI_AGENTS_LOG.md`; double extraction and double coding files and agreement: `docs/double_extraction/`.

5. **Website.** The pages only read the JSON/PNG files in the repository. Any value that does not exist yet is shown as "—"; no result is ever typed into the page.

The PubMed section of `docs/SEARCH_STRATEGY.md` is generated from the constants in `pubmed_search.py`. After changing the query, run `python living-search/scripts/build_search_doc.py` (`--check` verifies that the document is in sync).

## Deployment

1. Create a GitHub repository and push/upload all files, including `.github/` and `.nojekyll`.
2. *Settings → Pages → Deploy from a branch → `main` / `(root)`*.
3. The workflows commit data (`permissions: contents: write`). If a push is refused, check *Settings → Actions → General → Workflow permissions → Read and write permissions*.
4. In `living-search/oncoai_times.html`, set `GITHUB_OWNER` and `GITHUB_REPO`.
5. Optional: add an `NCBI_API_KEY` repository secret (*Settings → Secrets and variables → Actions*).
6. *Actions → "OncoAI Live baseline search" → Run workflow* (**once**). The weekly search then runs automatically.
7. Edit the `CONFIG` block at the top of `assets/site.js` (authors, contact).

Local preview: `python3 -m http.server` in the repository root, then open `http://localhost:8000` (the page does not work from `file://`).
Local analysis: `Rscript scripts/run_oncoai.R` (needs packages `metafor`, `jsonlite`).

## Renaming the project

The site name is **OncoAI Live**; the screening page keeps the short masthead *The OncoAI Times*, and file names keep the `oncoai` prefix. If the name changes again, update: the `<title>` of each page and the nav brand in `assets/site.js` (`chrome()`); the title, masthead, footer and `localStorage` keys (`oncoai_times_*`) in `living-search/oncoai_times.html` (rename the file too and update the links to it in `index.html`); the workflow names in `.github/workflows/`; the `tool` parameter in `pubmed_search.py`; the headers of `scripts/run_oncoai.R` and `docs/SEARCH_STRATEGY.md`; this README and `LISEZ_MOI.md`. Renaming the GitHub repository changes the website URL and requires updating `GITHUB_REPO`.

## Status

Preliminary title/abstract map (1 December 2026): 110 trials included, 42 pooled in the detection-rate meta-analysis, 68 in the narrative synthesis (see the website). PROSPERO registration pending. The Embase strategy is a draft that must be validated by a medical librarian before use. Results on the website are preliminary and not peer reviewed; not medical advice.

## Site views and companion review

A switch under the header filters every page: **All** · **Cancer** (every cancer category except colonoscopy and AI scribes) · **Colonoscopy** · **Ambient AI**. The view is carried in the URL (`?view=cancer`) and remembered in the browser. The Cancer-view pooled estimate is computed by `scripts/run_oncoai.R` (`by_view`).

The Ambient AI view is a companion review of randomized trials of ambient AI scribes and AI-drafted documentation in **all specialties**: `results/scribes.json` (15 RCTs, two blinded reviewers, raw files in `docs/double_extraction/scribes/`). Outcomes are in incompatible units, so effects are shown side by side rather than pooled.
