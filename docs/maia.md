# Maia-3 backend integration

ChessCard runs Maia-3 5M as an optional, persistent UCI subprocess during a job. Stockfish remains the objective chess evaluator. Maia is used only to record a human-move candidate ranking on a small, predetermined sample of quiet decisions; it does not change any current attribute score or generate a calibrated player rating.

## Runtime and evidence

The adapter is `backend/app/maia.py`. On the verified development machine, the executable is provided by the installed `maia3-runtime` 0.1.0 package at `backend/.venv/Scripts/maia3-uci.exe`. By default it launches with `--model maia3-5m --device cpu --no-use-amp --use-uci-history --local-files-only`, temperature 0, and MultiPV 5. One process is reused during a job. Model cache or startup failures mark Maia unavailable while Stockfish analysis proceeds. The runtime package itself is optional and is intentionally not added to the standard requirements because it brings a separate PyTorch runtime and model terms.

Maia positions are selected deterministically: at most two approximately evenly spaced player decisions per valid Rapid game, after move 12, where the player is not in check, the played move is quiet/non-checking, and at least four legal moves exist. This is a bounded sample for human-move preference evidence, not a validated Intuition measure. The actual eligible count and completed inference/cache counts are reported separately.

The adapter stores MultiPV order as a candidate ranking. The UCI interface does **not** expose policy probabilities, so ChessCard stores `policy_probability: null`. The request uses UCI `go nodes 1` only to trigger one model inference and return candidate lines; this is not a chess-search budget and cannot be compared to Stockfish node counts. UCI `score cp` is not an objective evaluation: Maia derives it from its value head. The separately named WDL fields are the value head's win/draw/loss estimate for the candidate line, not move-choice probabilities. Neither Maia rank nor WDL is converted into chess-skill points. Only Stockfish's root-position comparisons feed the existing technical engine-evidence report.

Raw per-position results are attached to game move evidence and persisted in SQLite's `maia_cache`, keyed by model/checkpoint revision, Maia Elo settings, and the position's move history. Completed game records also retain their Maia evidence. Jobs report the selected sample, processed samples, new model inferences, cache hits, failures, inference seconds and remaining unprocessed positions. Maia errors are recorded separately and do not invalidate Stockfish evidence.

## Configuration

Settings are environment variables (defaults shown):

| Variable | Default | Meaning |
|---|---|---|
| `MAIA_ENABLED` | `1` | Enable the optional Maia worker |
| `MAIA_EXECUTABLE` | `backend/.venv/Scripts/maia3-uci.exe` | Installed UCI executable |
| `MAIA_MODEL` | `maia3-5m` | Maia model alias |
| `MAIA_MODEL_REPO` | `UofTCSSLab/Maia3-5M` | Provenance label |
| `MAIA_HF_HOME` | `%USERPROFILE%/.cache/huggingface` | Hugging Face cache root |
| `MAIA_TIMEOUT_SECONDS` | `30` | UCI command timeout |
| `MAIA_MULTIPV` | `5` | Maximum candidate rankings collected |
| `MAIA_SELF_ELO` | `1500` | Maia conditioning option, on its training population scale |
| `MAIA_OPPO_ELO` | `1500` | Opponent conditioning option, on its training population scale |
| `MAIA_MAX_POSITIONS_PER_GAME` | `2` | Deterministic upper bound per game |

`SelfElo` and `OppoElo` are passed as UCI settings. The default 1500/1500 is a declared model-conditioning setting, not a user's rating and not a Chess.com conversion. Maia's training games are Lichess games; ChessCard has no validated cross-platform conversion and does not map a Chess.com Rapid rating into Maia's settings.

Disable Maia with `$env:MAIA_ENABLED='0'`; Stockfish and the existing technical report continue to work. Enable it with `$env:MAIA_ENABLED='1'`. The model must already be cached; local-files-only mode prevents a job from silently downloading or substituting a model.

## Verification

From `backend` in PowerShell:

```powershell
@'
import chess
from app.maia import MaiaEngine

with MaiaEngine() as engine:
    result = engine.predict(chess.Board(), chess.Move.from_uci("e2e4"))
    print(result)
'@ | .\.venv\Scripts\python.exe -
```

The backend regression suite includes fake-UCI tests and a live test that starts both installed Maia and Stockfish. A pipeline-level test verifies Maia evidence persistence/cache reuse. The live test is skipped if an executable is missing.

## Provenance and license

The installed engine identifies as Maia3 by CSSLab. The configured model is `UofTCSSLab/Maia3-5M`; this machine resolved checkpoint revision `b6559de2398d7140b985f28fd2c19fb5e47ddabe`. The model card describes a 5M-parameter human-move prediction model trained on Lichess games from January 2023 through July 2025 and points to the repository for code/weight terms. The upstream inference repository is AGPL-3.0. The Hugging Face model card directs users to the upstream repository for code/weight licensing details, so verify the exact terms before redistribution or hosted deployment. The local checkpoint is not copied into this repository.

References: [Maia-3 inference repository](https://github.com/CSSLab/maia3), [Maia3-5M model card](https://huggingface.co/UofTCSSLab/Maia3-5M), [upstream UCI behavior and options](https://github.com/CSSLab/maia3#uci-options).

## Limitations

- Maia predicts human move preferences; it does not establish objective move quality or psychological intuition.
- The model's rating conditioning belongs to its training population, not Chess.com Rapid. No validated conversion is implemented.
- MultiPV rank is an ordinal ranking. No policy probabilities are exposed by this UCI interface.
- The value-head WDL and derived centipawn compatibility score are not Stockfish evaluations.
- Maia is supplementary stored evidence only; it is not included in the uncalibrated descriptive loss metrics or any 0–100 attribute score.
- Two quiet decisions per game and a 5-candidate list provide limited coverage; attribute validity remains unvalidated.
