# Axion synthetic UI/control benchmark calibration v1

Status: executed calibration of hand-authored fixture pairs, not real model evaluation, production UI or foundation regression. Base e8ef0e01e545ca704ef0ec3597a82ce0b7ec081a. No existing source, dependency or workflow changes. No PR creation or extra CI because Actions overage protection is still unverified.

## Local verification
- Node v22.16.0: node --test benchmarks/ui-control-v1/verify-fixtures.mjs. 20 scenarios x 2 = 40 tests, 40 passed, 0 failed/skipped, two executions. X01 8 cases (7 baseline mismatches), X02 5 (5), X03 7 (5). Reference 20/20 correct; baseline 3/20 correct, 17 deliberate mismatches. A classification pass is not baseline correctness.
- Python Playwright with installed Chromium 144.0.7559.96, headless, offline context and requests aborted: python benchmarks/ui-control-v1/verify-layout.py (normal Python, not -O). Fixed authored HTML only; no candidate import. AXION_CHROMIUM can specify existing Chromium executable. AXION_LAYOUT_EVIDENCE_DIR can retain screenshots locally; default temporary screenshots deleted after run. No new install or downloads. 2 executions including final evidence capture. 8 viewport/fixture combinations, 4 classified conditions each = 32 expected observations matched. At widths 320/375/390 baseline overflow and visible-controls checks fail as expected, 1366 passes; reference all four conditions pass at all widths. Adjacent horizontal button bounding-box separation and keyboard focus order pass in both. This is geometric and focus-order evidence for static fixtures; not actual touch, timer operation, full accessibility, Safari, vision or real-device testing.
- Combined with pure-logic-v1: 98 Node calibration tests (58+40), plus 32 browser condition comparisons. Do not equate these with 130 actual model tests or project regressions.

## Reproducibility
Git blob hashes of locally executed files:
- baseline.mjs 5f99933b2858bca8207f947d68371baa8f61e2a6
- reference.mjs da4136cdb942e48431567b53dd58f9872d138a93
- verify-fixtures.mjs 40c5feded7214dd7231422a95d186dae2ca35412
- baseline.html d7365549d6c5bbd14653789fdbf7c1c45811adb6
- reference.html a90ec931965cff8769879a13c5dd0c044baded33
- verify-layout.py f4a569f5c738c73c5e582cd6b0da225af6594bd7

Local final 390px PNG SHA-256 (captured, not checked into Git):
- baseline: 1f86ff3702df8c3e19c0e760ff6465987d4a6d4c544589532a25a9724bd2ef1d
- reference: faa3197a3f393bc655c91e6ad9dca9ee1c3e596bf3bf4252745f522129cc63f0

## Remaining gates
Eight planned task categories now have authored calibration fixtures, not eight completed real AI benchmarks. X02 is pure serialized-record classification, not durable recovery. X03 is bounded invalid-proposal counting only. U01 visual comprehension remains unverified; text-only model cannot claim image understanding. Independent reviewer, separate sealed holdout, actual model generation, candidate isolation, accepted foundation, genuine browser/device/integration tests and actual repair evidence remain required. No promotion of synthetic fixtures to Development-Hub learning knowledge.
