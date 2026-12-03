# Reference population and human-move research

## Stage 1: dedicated Lichess research database

The newer Stage 1 pipeline is in [`lichess-research-dataset.md`](lichess-research-dataset.md) and `backend/app/lichess_research.py`. It incrementally builds a separate SQLite research database from official source archives toward a 5,000-game Rapid target. At the latest verification, 425 real games from an official bounded prefix are persisted; expanding the archive was blocked by outbound HTTPS socket permission (`WinError 10013`). See the Stage 1 document for provenance, independent SQLite counts, and the fixture-versus-real-data distinction. This is separate from the older 7,000-game pilot PGN exporter described below.

## Lichess Rapid pilot builder

`backend/app/reference_data.py` is an offline ingestion step for downloaded monthly Lichess Open Database PGNs. It accepts plain `.pgn` or `.pgn.zst` files (the latter needs the optional `zstandard` package), filters games labeled **Rated Rapid game**, checks the time-control estimate, requires both recorded ratings and a complete result, drops explicitly titled BOT accounts, and makes a deterministic reservoir sample by six 400-point bands of the two players' mean native Lichess rating. A final cap limits either account to 12 selected games. Exported names are replaced by dataset-scoped player IDs; the adjacent manifest records file metadata, exclusions, sample sizes, band counts and limitations.

Example after downloading a monthly game file from the official database:

```powershell
cd C:\Users\user\Desktop\ChessCard\backend
.\.venv\Scripts\python.exe -m app.reference_data C:\data\lichess_db_standard_rated_2026-11.pgn.zst --output data\reference\lichess-rapid-pilot.pgn --target-games 7000
```

The requested 7,000 is a target, not a promise: the manifest reports the actual sample. The banding is a pilot sampling aid, not a rating conversion, ability label or representative population estimate. Mean-rating band assignment is a pragmatic compromise for game-level sampling. The PGN dump does not supply full rating deviation, account age, or reliable universal bot identity; those remain data limitations. This legacy exporter is separate from Stage 1 and has not produced a 7,000-game artifact.

Lichess states that its database exports are CC0 and may be downloaded, modified and redistributed. Each resulting artifact still carries provenance and this manifest. Source: [Lichess Open Database](https://database.lichess.org/).

## What remains necessary for Chess.com calibration

Lichess ratings remain native Lichess ratings in the pilot. ChessCard does not map them to Chess.com Rapid or FIDE. A cross-platform model needs a consented or otherwise reliable set of dual-platform identities with near-contemporaneous established Rapid ratings, multiple rating observations, and player-separated train/test partitions. Fit a monotone relationship only after inspecting coverage and selection bias; bootstrap by player and retain prediction intervals. The product should withhold absolute ability ratings until this model and independent attribute validation pass held-out checks. A 7,000-game pilot by itself does not establish that conversion.

The six present outputs remain descriptive engine evidence organized into provisional decision contexts. The current single-family priority prevents one recorded move from appearing in multiple attribute aggregates, but it does not prove that the constructs are independent. In particular, quiet middlegame selection is not strategic understanding, king-zone counts are not a full attack/defense annotation, and top-three engine agreement does not reveal the player's thought process. Do not treat the current intervals as construct validity.

Hikaru Nakamura and Javokhir Sindarov studies require actual Rapid games, common Stockfish settings, position-level expert annotations, and matched player comparisons. None are bundled. Do not infer validation from reputation or public game availability alone.

## Maia integration and limits

Maia-3 5M is now integrated as an optional backend UCI subprocess. Stockfish remains the objective evaluator. Maia is sampled on a maximum of two deterministic quiet decisions per Rapid game and records its ordered MultiPV candidates; this supports descriptive human-move preference research only. It does not create attribute or Overall scores. The current pipeline stores no policy probabilities because this UCI output does not expose them. Its WDL values are the Maia value head, not Stockfish scores.

The installed model is trained on Lichess human games, so Maia's conditioning Elo remains on the model's native population scale. ChessCard applies no Chess.com conversion. The model's value for an Intuition construct has not been validated; Maia evidence must not be interpreted as thought process or ability. For runtime, sampling, cache, failure behavior and provenance, see [`maia.md`](maia.md).



## Current execution status

Stage 1 is paused at 425 of 5,000 verified real games. The local database and partial November 2026 archive are preserved. The bounded resume attempt was blocked by the managed process's outbound HTTPS socket permission (`WinError 10013`). Current provenance, SQLite counts, and resume instructions are in [`lichess-research-dataset.md`](lichess-research-dataset.md). A prefix of a dump is not representative merely because it contains many games. Source: [Lichess Open Database](https://database.lichess.org/).

The Maia-3 runtime and 5M checkpoint were available locally and exercised through both the adapter and the ChessCard analysis API. The upstream [Maia-3 inference repository](https://github.com/CSSLab/maia3) provides CPU-capable model variants and documents MultiPV plus value-head WDL output. Its code repository lists AGPL-3.0; confirm the applicable code/weight terms before redistribution or hosted deployment. Runtime details and observed results are documented in [`maia.md`](maia.md).

No dual-platform player-matched Chess.com Rapid/Lichess rating observations are bundled. Do not fit or deploy a cross-platform mapping from this Lichess pilot, raw rating values, or Maia labels. Absolute ratings and Overall remain unavailable pending lawful matched-player data, attribute-specific annotation, player-separated training and held-out validation.
