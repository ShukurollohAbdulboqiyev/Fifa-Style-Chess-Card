# ChessCard

ChessCard analyzes up to 200 recent Chess.com Rapid PGNs with Stockfish and presents a designed, evidence-first player profile. The profile separates measured engine evidence from validated chess skill. It does not invent a 0–99 ability score or overall rating without suitable reference data and held-out validation.

## Product workflow

1. Enter a Chess.com username and choose 50, 75, 100, 150 or 200 (default 100).
2. The backend retrieves and filters Rapid games before PGN analysis. Blitz, Bullet and Daily games are excluded.
3. Live job stages reflect completed archive requests, selected games, engine analysis, scoring and card finalization.
4. The player card shows actual game count, game-level median Chess.com Rapid rating, six evidence groups, sample counts, limitations and game-clustered intervals.
5. Download the displayed card as a 3× PNG.

## Architecture

- `frontend/`: Next.js, TypeScript, responsive profile and card, attribute detail panel, browser PNG export.
- `backend/`: FastAPI, Chess.com profile/archive client with ETag/Last-Modified cache, `python-chess` parser, Stockfish UCI engine, evidence extraction, opponent-clustered intervals, persistent SQLite jobs and completed-game cache. Job progress includes actual evaluated positions and a live FEN/move/search snapshot; concurrent Stockfish jobs are bounded (one worker by default).
- `backend/data/chesscard.sqlite3`: jobs, HTTP validators and completed per-game engine work. Set `CHESSCARD_DATA_DIR` to relocate it. Do not publish this local user data.
- `backend/tests/`: offline fixture tests using Python's standard `unittest`; no engine/network needed.
- `docs/scoring.md`: exact search protocol, family eligibility, formulas, calibration limits, validation plan and UX references.
- `backend/app/reference_data.py`: reproducible, pseudonymizing Lichess Rapid pilot builder for locally downloaded monthly PGNs.
- `docs/research-pipeline.md`: Lichess sampling method, cross-platform calibration requirements, Maia research and integration limitations.

## Windows PowerShell setup

Install Python 3.11+, Node.js 20+ (with npm), and place the Stockfish Windows executable at `backend\bin\stockfish.exe`. The backend resolves this default to an absolute path from its project directory. `STOCKFISH_PATH` can override it when needed. The API health check verifies file accessibility, and the engine performs a real UCI handshake when a job starts.

Backend window:

```powershell
cd C:\Users\user\Desktop\ChessCard\backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Frontend window:

```powershell
cd C:\Users\user\Desktop\ChessCard\frontend
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npm install
npm run dev
```

Open http://localhost:3000. You can point the frontend to another API with `NEXT_PUBLIC_API_URL` before starting Next.js.

In this workspace, ports 8000 and 3000 were already serving an older ChessCard API and Next.js page. I left those identified processes running and started the updated checkout on **8001** and **3001** to avoid stopping a possibly active analysis. To run the updated checkout in this environment, use these two PowerShell windows:

Backend:

```powershell
cd C:\Users\user\Desktop\ChessCard\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Frontend:

```powershell
cd C:\Users\user\Desktop\ChessCard\frontend
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:8001'
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npm run dev -- --hostname 127.0.0.1 --port 3001
```

Open http://127.0.0.1:3001. `/api/health` reports whether the configured Stockfish executable is accessible. The default executable path is `backend\bin\stockfish.exe`; override `STOCKFISH_PATH` only if you use another installed binary.

## Interactive Analysis Room

The Analysis Room displays persisted stages, completed games and positions, current game/ply/FEN, last completed Stockfish search metadata, an evidence-only preliminary profile, an estimated remaining time based on observed position throughput, and locally sourced chess facts rotating every 30 seconds. The fact timer is independent of backend polling. Refreshing restores the current job; after a backend restart, interrupted jobs resume from completed-game caches. Stockfish nodes/depth are reported after a search returns, not as a fabricated live stream.

## Lichess research dataset — Stage 1

Stage 1 targets exactly 5,000 validated, player-balanced Lichess Rapid games in a separate research database. The downloader supports bounded, resumable official archive prefixes; the acquisition loop, filters, provenance report and query interfaces are documented in [docs/lichess-research-dataset.md](docs/lichess-research-dataset.md). The dataset is not a Chess.com rating calibration set. No real dataset is bundled because outbound access to the Lichess archive is blocked in this managed environment.

The earlier `app.reference_data` command remains a separate legacy PGN pilot exporter and is not the Stage 1 database builder.

## Tests and measurements

Offline backend checks:

```powershell
cd C:\Users\user\Desktop\ChessCard\backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Frontend contract checks and production build:

```powershell
cd C:\Users\user\Desktop\ChessCard\frontend
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npm test
npm run build
```

Measure a live cold analysis at every requested size (network and Stockfish required):

```powershell
cd C:\Users\user\Desktop\ChessCard\backend
.\.venv\Scripts\python.exe -m app.benchmark_sample YOUR_CHESSCOM_USERNAME
```

The benchmark disables completed-game analysis caching so each size measures actual engine work. It separately prints archive fetch time, PGN/identity parsing, feature extraction, Stockfish time, scoring, total time, engine calls and nodes. Results vary with CPU, engine build, account game count, API response/cache validators, and the configured Stockfish node budget. No live timing claim should be made until this command has run on a configured machine.

## Analysis limitations

- Values on the card are engine expected-score loss in context, not ability scores, percentiles, or accuracy. The overall rating is omitted.
- Attack, Defense, Calculation, Strategy, Intuition and Technique are provisional context proxies, with one primary family per move to avoid counting the same move multiple times.
- Intuition is explicitly a quiet-choice proxy. PGNs do not reveal thought process.
- Search comparison is made from the same root using constrained best and played moves, equal node limits and MultiPV=1. Quiet-choice candidate search is separate. This search setup still needs deeper reference comparison and runtime validation.
- No Stockfish binary, live Chess.com reachability, reference-population corpus, saved historical PGNs, or independent expert annotations were present in the implementation environment. Therefore the historic analysis cannot be reproduced, Hikaru Nakamura/Sindarov cases have not been independently reviewed, and population calibration is not claimed.
- The application preserves/reuses completed game analyses in local SQLite and marks interrupted jobs after restart. A new job on the same recent game set reuses cache. Cancellation is cooperative between searches/moves; a currently running Stockfish search must finish before cancellation takes effect.
- Lichess ratings, Chess.com Rapid ratings and FIDE classical ratings are not interchangeable. Data licensing and coverage need review before building a pooled reference corpus; see `docs/scoring.md`.
- Maia-3 5M is integrated as an optional human-move ranking source. Its raw candidate ranks and distinct value-head WDL are retained as supplementary evidence; they do not enter attribute scores. See [`docs/maia.md`](docs/maia.md) for configuration, provenance, local verification and limitations. No Chess.com/Lichess rating conversion or calibrated ChessCard ability scale is claimed.

## UX references

The design follows cited research about cognitive load, progressive disclosure, appropriate transparency, WCAG 2.2, and reduced motion. Sources and implementation limits are documented in `docs/scoring.md`.
