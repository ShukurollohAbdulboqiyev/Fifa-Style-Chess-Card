# ChessCard implementation status

Status separates working functionality from research claims. A working interface or passing fixture test does not imply a validated chess construct.

## Implemented and exercised

- Next.js interface with Rapid game choices, live Analysis Room, sourced rotating facts, interactive position history, technical report, provisional player profile, and PNG export wiring.
- FastAPI job workflow with persisted progress, cancellation, retry presentation, Rapid-only filtering and backend game-count validation.
- Stockfish 19 objective move comparison and engine metadata. This supports technical evidence, not direct psychological or skill scores.
- Optional Maia-3 5M UCI adapter. Maia move rankings remain separate from Stockfish evaluations; no probabilities or ability scores are fabricated.
- Attribute-specific evidence contexts with exclusive primary-family assignment, position/game/opponent counts, engine-loss units, and inspectable examples.
- Opponent-cluster bootstrap uncertainty where enough opponent identities exist. Missing opponent identities now cause game-weighted descriptive aggregation and withhold the opponent interval.
- Separate Technical Analysis Report and Final Player Card presentation. When calibration is unavailable, the application withholds all six numeric abilities and Overall.
- Stage 1 incremental SQLite ingestion, source-hash parse cache, provenance, deduplication and bounded archive resume. The existing dataset is preserved.

## Provisional, not validated as chess abilities

- Attack, Defense, Calculation, Strategy, Intuition and Technique are experimental decision-context summaries. Current feature gates are proxies; engine agreement and positional counts do not prove initiative, defensive resourcefulness, calculation depth, strategic understanding, intuition or technique.
- Maia human-move predictions are not a validated Chess.com skill measure, and Maia conditioning ratings are not converted.
- Bootstrap intervals describe sampling variability under recorded opponent clusters. They do not establish construct validity or population calibration.
- Visual design has automated contract and build checks; no moderated user study or full device screenshot review is claimed.

## Not implemented or blocked

- Universal absolute 0–100 attribute calibration and Overall. They remain unavailable, not estimated from engine-loss percentages.
- A reliable empirical Lichess-to-Chess.com Rapid rating mapping. No matched-player calibration data is bundled.
- An independent expert-annotated validation corpus for the six attributes. Hikaru Nakamura and Javokhir Sindarov are potential qualitative case studies, not ground truth or numerical targets; no blinded expert comparison is claimed.
- Completion of the Stage 1 Lichess dataset. It is paused at **425 / 5,000** games. The remaining 4,575 games require resuming the bounded official archive ingestion in [`lichess-research-dataset.md`](lichess-research-dataset.md). The latest managed-process request failed with HTTPS socket `WinError 10013`.
- Human participant evaluation of the UX and visual review of exported PNGs across desktop/mobile devices.

## Next validation gates

1. Resume and independently verify exactly 5,000 real Stage 1 Rapid records.
2. Obtain lawful, near-contemporaneous matched Chess.com Rapid/Lichess ratings; fit and player-holdout validate any mapping.
3. Define expert annotation protocols and validate each attribute separately on held-out players. Keep the card provisional until this passes.
4. Validate an Overall composite on held-out players; otherwise continue withholding it.
5. Run usability tasks and inspect real browser screenshots at representative desktop and mobile widths.
