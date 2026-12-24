# Checkup results

Procedure: root `claude/checkup.md`. Bench: `node suite/claude/bench.js goldie` (headless Edge on the PC; no phone).

## Baseline (2026-12-24, v0.4.0, first run)
| Number | Value |
|---|---|
| Total size (no .git) | 399 KB, 69 KB of it fonts |
| index.html | 72 KB, 779 lines |
| Named functions with no callers | 0 of 42 |
| Empty catch blocks | 13 (index.html 2, shared files 11) |
| Network calls with no timeout | 0 (app 30 s, service 15 s) |
| Shared files vs kit masters | sync, feedback, guard, net identical |
| TODO/FIXME, debugger, keys in files | 0 / 0 / 0 |
| Start-up errors and warnings | 0 (5 opens) |
| Cold first paint / load (ms) | 2,548 / 2,156 (one cold open) |
| Warm first paint / load, avg (ms) | 114 (worst 232) / 83 (worst 94) |
| R() redraw avg / p99 / worst (ms, 300 calls) | 0.08 / 0.30 / 0.40 |
| JS heap, DOM nodes | 1.2 MB, 4,260 |
| check-goldie / check-sec 21344 | OK, 121 checks / OK, 45 figures match, 0 wrong |
| app-check --gate | FAIL, 1 blocking: the v2 fixture (Open list 1). Cold first paint 1,036 ms at CPU 4x slower; opens offline |

## Open list
1. `claude/fixtures/v2-example.json` holds only the start screen snapshot (`goldie-v1-snap`), not a save, so the push gate fails and saved data version 2 has no fixture. The app loses nothing. Proposal: save it again from the app once there is data (`app-check --save-fixture`).
2. The bench's one cold open was slow (2.5 s); app-check's was 1.0 s on a slowed CPU. Look at it only if the next checkup repeats it.

## Log
| Date | Version | Parts | Fixed | Worst finding |
|---|---|---|---|---|
| 2026-12-24 | v0.4.0 | bloat, health, speed (first run) | nothing zero-risk found | v2 fixture is not a save, gate fails |
