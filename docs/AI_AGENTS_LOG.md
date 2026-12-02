# AI agents used to build OncoAI Live — provenance log

The agents below were temporary instances of Claude (Anthropic), started by the coordinating Claude session during the build of this project on 1 December 2026. They are **not** programs stored in this repository: each worked on one task, then stopped. Their output is visible only through the files and commits listed here. The coordinating session reviewed every output before it was committed.

The only automated actor that lives in the repository is **living-search-bot**: the GitHub Actions workflows in `.github/workflows/` (weekly PubMed search, baseline search, R analysis).

## Evidence work (affects the data — must be verified by human reviewers before publication)

| Agent | Task | Output | Checks done by the coordinator |
|---|---|---|---|
| Curie (screener A) | PubMed search, half A (MeSH AI, computer-assisted diagnosis, "artificial intelligence", "machine learning", "deep learning"); title/abstract screening | 672 records screened | Double screening with Röntgen on 233 overlapping records: 223 agreements (95.7%), 10 conflicts adjudicated |
| Röntgen (screener B) | PubMed search, half B (CADe/CADx, neural networks, LLM, AI-assisted…, auto-segmentation, radiomics); title/abstract screening | 401 records screened | Same double-screening comparison; date-filter bug found and corrected for both halves |
| Pasteur (screener G) | Complementary search for records described as randomized but not yet tagged as RCT in PubMed | 472 records screened, 16 additional inclusions | One inclusion moved to "uncertain" by the coordinator |
| Röntgen (extractor) | Detection-rate data extraction from the 110 abstracts | 46 trials with usable data | All quotes and numbers re-checked word for word against abstracts re-downloaded from PubMed; arm orientation re-read for every trial; 4 trials excluded and 3 adjusted by the coordinator (see `docs/MAPPING_PRISMA_2026-12-01.md`) |
| Curie-2 (extractor) | Independent, blinded second extraction of the 110 abstracts (no access to the first extraction) | 45 trials judged usable | Eligibility for pooling: agreement 105/110, Cohen κ = 0.91; the 41 trials pooled by both extractors have risk ratios that agree within 2%; the 5 disagreements are trials excluded by pre-specified rules (non-cancer endpoint ×2, non-randomized comparison, odds ratio only) or analysed in the separate 'AI replacing a human step' comparison. The pooled result is unchanged. (A first attempt, 'Curie', had stopped at a usage limit.) |
| Coordinator + Fleming | SWiM direction-of-effect coding of the 68 trials not pooled, done twice independently (Fleming blinded to the first coding) | `results/evidence_map.json` (`swim_coder1`, `swim_coder2`, `swim`) | Agreement 56/68 (82%), Cohen κ = 0.69; 12 disagreements adjudicated by the coordinator on the primary outcome |
| Coordinator | Extended ambient-AI / AI-scribe search (oncology terms) | `results/evidence_map.json` (`context`, since removed) | No oncology RCT found at the time; superseded by the companion review below, which found Toussi 2026 (not indexed as an RCT) |
| Osler | Companion review, reviewer 1: RCTs of ambient AI scribes / AI-drafted documentation in all specialties (search, selection, extraction) | `docs/double_extraction/scribes/reviewer1_osler.json` | 12 included, 67 excluded |
| Laennec | Companion review, reviewer 2, blinded to Osler, different search strategy (MeSH, snowballing, registries) | `docs/double_extraction/scribes/reviewer2_laennec_blinded.json` | 16 included, 73 excluded |
| Coordinator | Adjudication of the 6 disagreements on the abstracts; final data set | `results/scribes.json` | 15 RCTs (κ = 0.89 on 55 records assessed by both) |

## Website work

| Agent | Task | Commit |
|---|---|---|
| Gutenberg | Browser QA of the first version, `docs/SEARCH_STRATEGY.md`, `README.md`, `LISEZ_MOI.md` | `1444d49` |
| Snow | PRISMA 2020 flow diagram (`methods.html`) | `eb6eed2` |
| Hopper | iPhone / foldable navigation (`assets/site.css`, `assets/site.js`, mobile layout of `living-search/oncoai_times.html`) | `08c4728` |

## Limits to state when presenting or publishing

- Screening and extraction were done by AI agents on **PubMed titles and abstracts only**. Full-text review, EMBASE, risk-of-bias assessment (RoB 2) and **double human screening and extraction** are still required.
- Agent outputs (raw screening decisions with reasons) are kept in `docs/mapping_screening_2026-12-01.json`.
