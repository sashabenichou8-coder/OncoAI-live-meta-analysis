# Double extraction and double coding — comparison report (1 December 2026)

## Detection-rate extraction (meta-analysis)
```
Usable for meta-analysis — final(1st+adjudication) vs Curie-2: both 41, only1st 1, only2nd 4, neither 64; agreement 0.955, kappa 0.905
Both usable: 41; RR identical within 2%: 41
  DIFF 36686571: in1st=True in2nd=False RR1=1.074 RR2=1.075 (pct) | C2 note: AMBIGUOUS: control has no AI but has extra human observer; numbers sufficient if accepted
  DIFF 36749213: in1st=False in2nd=True RR1=None RR2=2.385 (counts) | C2 note: malignant nodule detection 8/5238 vs 0/5238
  DIFF 41848489: in1st=False in2nd=True RR1=None RR2=1.641 (pct) | C2 note: no lung cancer in either arm; all-nodule rate 52.9 vs 32.6 also reported
  DIFF 41935575: in1st=False in2nd=True RR1=None RR2=None (None) | C2 note: Endocuff in both arms; 696 randomized 1:1, per-arm n not stated; PP OR 1.09 (0.79-1.52)
  DIFF 42250891: in1st=False in2nd=True RR1=None RR2=None (None) | C2 note: facility-level random selection with pre/post deployment (difference-in-differences type, quality improvement study); ADR 50.7->54.9 CADe sites vs 51.8->51.1 co
```

Final decisions for the 5 disagreements: 36749213 and 41848489 excluded (endpoint = lung nodules, not cancer or precancerous lesion); 42250891 excluded (before/after facility comparison, not a randomized-arm comparison); 41935575 excluded (odds ratio only, no per-arm counts); 36686571 kept in the separate "AI replacing a human step" comparison. Pooled result unchanged.

## SWiM direction-of-effect coding (narrative synthesis)
```
SWiM coding: n=68, agreement 56/68 (0.824), Cohen kappa 0.691
coder1 {'ai': 38, 'mixed': 8, 'none': 19, 'unclear': 3}
coder2 {'ai': 39, 'mixed': 3, 'none': 25, 'unclear': 1}
final (after adjudication) {'ai': 38, 'mixed': 3, 'none': 25, 'unclear': 2}
```

The 12 disagreements were adjudicated on the primary outcome (AI arm vs arm without AI); final codes and the adjudication note for each are stored in `results/evidence_map.json` (`swim`, `swim_coder1`, `swim_coder2`, `swim_adjudication`).
