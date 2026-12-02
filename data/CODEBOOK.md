# Extraction codebook — `data/extraction.csv`

Copy `extraction_template.csv` to `extraction.csv`, add **one row per randomized trial** (most recent report only), then run `Rscript scripts/run_oncoai.R`.
UTF-8 CSV, comma-separated, decimal point `.` (a decimal comma is also accepted). Leave a cell empty (or write `NR`) when a value is not reported.

## Identification

| Column | Content | Example |
|---|---|---|
| `Study_ID` | Unique ID (required, no duplicates) | `Smith_2025` |
| `First_Author` | First author surname | `Smith` |
| `Year` | Year of the most recent report | `2025` |
| `Acronym` | Trial acronym, if any | `AI-SCREEN` |
| `Citation` | Full reference shown on the Citations tab | `Smith J, et al. Title. Journal. 2025;12(3):100–10.` |
| `Comparison` | `assist` or `replace` (see below) | `assist` |
| `Domain` | One of the 7 values below (lower case, exact text) | `screening and early detection` |
| `Tumortype` | Free text, but keep it consistent (also used as a subgroup factor) | `breast` |
| `N_total` | Total randomized participants | `1200` |

**Comparison**

- `assist` — AI-assisted care (clinician + AI) vs standard care without AI.
- `replace` — AI replacing a human step (e.g. AI as one of the two readers, autonomous triage) vs the standard human workflow.

**Domain** (exact values)

- `precancerous colorectal lesions (colonoscopy)` — AI during colonoscopy for adenoma/polyp detection or characterisation (CADe/CADx, quality AI). Kept separate because the target is a precancerous lesion, not cancer.
- `ai scribes and ambient documentation` — ambient AI / AI scribes drafting clinical documentation; the companion review (all specialties) is in `results/scribes.json`
- `screening and early detection` — screening/early detection of cancer itself (e.g. mammography, lung CT, upper GI endoscopy)
- `diagnosis and staging`
- `radiotherapy`
- `systemic therapy and decision support`
- `supportive care and follow-up`

## Endpoints

Ratio measures, AI arm vs control arm (AI in the numerator). For each endpoint, fill **either** the reported ratio with its 95% CI **or** the raw counts (RR endpoints only). If both are filled, the reported ratio is used.

| Prefix | Endpoint | Measure | Direction favouring AI |
|---|---|---|---|
| `DET` | Detection rate of cancer or precancerous lesion (e.g. cancer detection rate, adenoma detection rate) | RR | RR > 1 |
| `RECALL` | Recall / false-positive rate | RR | RR < 1 |
| `OS` | Overall survival | HR | HR < 1 |
| `ACU` | Acute care use (ED visits / unplanned admissions) | RR | RR < 1 |

- Reported ratio: `<EP>_est`, `<EP>_lo`, `<EP>_hi`.
- Counts: `<EP>_events_AI`, `<EP>_n_AI`, `<EP>_events_ctrl`, `<EP>_n_ctrl`.
- **Cluster-randomized trials:** enter the cluster-adjusted ratio and CI, not raw counts (raw counts ignore clustering and give a CI that is too narrow).
- HRs (`OS`) must be entered as ratio + CI.

## Subgroup factors (free categorical text, keep levels consistent)

| Column | Suggested levels |
|---|---|
| `AI_type` | `Deep learning` · `Classical machine learning` · `Large language model` |
| `AI_role` | `Concurrent assistance` · `Second reader` · `Triage` · `Autonomous` |
| `Regulatory_cleared` | `Yes` · `No` (CE mark / FDA clearance at the time of the trial) |
| `Tumortype` | e.g. `breast`, `colorectal`, `lung` … |
| `Randomization_unit` | `Individual` · `Cluster` |
| `Blinding` | `Open` · `Blinded` |
| `RoB2_overall` | `Low` · `Some concerns` · `High` |
| `Centers` | `Single` · `Multi` |
| `Region` | `Europe` · `North America` · `Asia` · `Other` |
| `Sample_over_1000` | `Yes` · `No` |
| `Publication_type` | `Full` · `Abstract-only` |
| `Industry_funded` | `Yes` · `No` |
| `CONSORT_AI` | `Reported` · `Not reported` |

A subgroup plot is produced only when a factor has ≥ 2 levels and ≥ 3 trials for that endpoint. A pooled estimate is produced only when ≥ 2 trials contribute (`MIN_K_POOL` in the R script).
