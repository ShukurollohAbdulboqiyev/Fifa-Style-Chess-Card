# ChessCard Lichess Rapid research dataset — Stage 1

**Current status: PAUSED at 425 / 5,000 real games.** The 425 verified SQLite rows and the 1 MiB November 2026 archive prefix are preserved. No additional archive acquisition is running. Resume only from a network-enabled process using the bounded PowerShell procedure below; ingestion is incremental and will retain the existing records.

## Scope and source

The builder targets exactly **5,000 accepted games** from the official [Lichess Open Database](https://database.lichess.org/). Its monthly standard PGN exports contain multiple time controls rather than a Rapid-only archive. Lichess publishes the exports under CC0, and documents that `.pgn.zst` files can be partially decompressed. The code therefore supports bounded official archive prefixes instead of requiring a complete monthly archive (the current standard monthly dump is tens of GB compressed).

The acquisition command records the source URL, month, download time, number of downloaded bytes, archive total size when the server provides it, SHA-256 of downloaded bytes, whether the source is partial, and the known source-order limitation. A partial-file SHA-256 is never represented as the hash of the full archive. For a manually supplied archive without a sidecar, download time, total archive size and completeness are explicitly unknown.

## Eligibility rule

A game is eligible only when all of the following hold:

1. `Event` contains `Rated Rapid game`, case-insensitively.
2. `TimeControl` is an unambiguous `base+increment` integer pair and `base + 40 × increment` is at least 600 and below 1,800 seconds. This is a plausibility check alongside Lichess's own Rapid event label, not a Chess.com time-control conversion.
3. Result is `1-0`, `0-1`, or `1/2-1/2`.
4. A recognized, non-abandoned termination is recorded.
5. Both ratings are present and 800–4000. Only games whose mean rating falls into the requested report bands (800+) can be sampled. These values remain native Lichess ratings.
6. Both player IDs are present and distinct; neither side has the explicit `BOT` title.
7. PGN has a nonempty mainline, no parser errors, a valid initial board and legal moves throughout. A checkmate or stalemate termination must agree with the final board.

Duplicates are detected across all supplied inputs by hashing normalized player identities, date, time control, result and UCI move sequence. Player IDs stored in the database and normalized PGNs are stable, dataset-scoped SHA-256 pseudonyms; raw account names are not retained.

## Sampling and interpretation

The default requested sample is 5,000. The deterministic sampler orders candidates by SHA-256 priority, first fills equal quotas across the eight specified **Lichess** mean-rating bands, then fills remaining capacity globally while capping each player's appearances at 20 games. Ingestion is incremental: it preserves all rows already stored, appends unseen game IDs in a transaction, and reuses a parse cache keyed by source URL and downloaded-byte SHA-256. A shorter first pass is persisted and later passes fill remaining slots. Repeated ingestion is idempotent. The report exposes candidate/rejection counts and independently queried persisted row count. The dataset is not a census and band-balanced selection does not preserve Lichess population frequencies. Prefix downloads can also bias time and source ordering; these limitations are part of the stored report.

The database contains a `games` table with game key, pseudonymous players, each player's native rating, mean-rating band, clock, date, result, termination, canonical PGN, ply count, opening/ECO and source archive. `datasets` stores the complete JSON provenance and quality report. It is an isolated database at `backend/data/reference/lichess_rapid_research.sqlite3`, separate from `chesscard.sqlite3` live jobs and caches.

Query functions are available in `app.lichess_research` for games by rating band, positions by band, observed FEN/move frequencies, player-balanced samples and opening/time-control distributions. The move-frequency query is descriptive and is not an engine evaluation or strength score.

## Windows acquisition and build

Run from the backend directory. This PowerShell loop grows official monthly prefixes in 1 MiB increments and validates the accumulated sources after each increment. It stops as soon as 5,000 eligible, deduplicated and player-balanced games can be persisted. `download-partial` resumes interrupted transfers and can extend an already completed prefix when called with a larger cumulative byte cap. The exact prefix needed depends on filtering and rating-band availability.

```powershell
Set-Location C:\Users\user\Desktop\ChessCard\backend
$sourceDir = Join-Path (Get-Location) 'data\reference\source'
New-Item -ItemType Directory -Force -Path $sourceDir | Out-Null
$months = @('2026-11', '2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05', '2026-04', '2026-03', '2026-02', '2026-01', '2025-12')
$reportFile = Join-Path (Get-Location) 'data\reference\stage1-ingestion-report.json'
$complete = $false
for ($cap = 1MB; $cap -le 32MB -and -not $complete; $cap += 1MB) {
    foreach ($month in $months) {
        $archive = Join-Path $sourceDir "lichess_db_standard_rated_$month.pgn.zst"
        .\.venv\Scripts\python.exe -m app.lichess_research download-partial `
            --month $month --max-bytes $cap --output $archive
        if ($LASTEXITCODE -ne 0) { throw "Archive download failed for $month" }

        $archives = @(Get-ChildItem $sourceDir -Filter 'lichess_db_standard_rated_*.pgn.zst' |
            ForEach-Object { $_.FullName })
        & .\.venv\Scripts\python.exe -m app.lichess_research ingest $archives `
            --target-games 5000 --max-games-per-player 20 `
            --report-file $reportFile --database .\data\reference\lichess_rapid_research.sqlite3
        if ($LASTEXITCODE -ne 0) { throw "Dataset ingestion failed; inspect the error above" }
        $status = Get-Content $reportFile -Raw | ConvertFrom-Json
        Write-Host "Parsed $($status.counts.parsed_games); eligible this pass $($status.counts.eligible_unique_candidates); rejected $($status.counts.rejected_source_games); newly persisted $($status.counts.newly_persisted_games); total persisted $($status.counts.persisted_games)"
        if ($status.counts.persisted_games -ge 5000) { $complete = $true; break }
    }
}
if (-not $complete) { throw "5,000 eligible games were not found within the 32 MiB per-month cap. See $reportFile and add official months or increase the cap." }
& .\.venv\Scripts\python.exe -m app.lichess_research report `
    --database .\data\reference\lichess_rapid_research.sqlite3
if ($LASTEXITCODE -ne 0) { throw 'Persisted dataset report failed' }
& .\.venv\Scripts\python.exe -c "import sqlite3; c=sqlite3.connect(r'data\reference\lichess_rapid_research.sqlite3'); n=c.execute('select count(*) from games where dataset_version=?', ('lichess-rapid-5000-v1',)).fetchone()[0]; print(f'Verified persisted rows: {n}'); assert n == 5000; c.close()"
```

`zstandard>=0.23,<1` is listed in backend requirements. Preserve each `.source.json` sidecar with its archive. To avoid a re-download, re-run only the `ingest` command against existing source files. A failed resume restores the canonical archive filename and provenance sidecar while keeping the verified prefix available for the next attempt.

Manually downloaded complete archives have no downloader sidecar by default. After verifying the URL and source yourself, pass `--allow-unverified-local-source`; the report will still record the actual file's byte count and hash but will not pretend it verified the download date or complete-archive checksum.

## Quality report

The generated report includes source bytes and hashes, records parsed, unique eligible candidates, accepted/persisted count, rejection counts by reason, unique selected players, native Lichess rating bands and summary, time controls, results, termination values, game length, opening distribution, per-player representation, deduplication count, sampling exclusions, and whether exactly 5,000 rows were persisted.

`rating_band` is the mean of a game's two Lichess ratings and is used only for stratified sampling. Player-level median-rating bands are reported separately. These bands are not Chess.com equivalents.

## Current validation status

The local database currently contains 425 real games parsed from a 1 MiB prefix of the official November 2026 archive. The prefix is not a complete archive. Its sidecar records the official URL, source month, downloaded byte count, total archive size, ETag, Last-Modified, download time and prefix SHA-256. An independent SQLite query confirms 425 rows, 425 distinct game IDs and zero duplicate-ID groups for `lichess-rapid-5000-v1`; the target is not met. A resume attempt from 1 MiB to 2 MiB was blocked by the managed environment: Python `urllib` raised `URLError` wrapping Windows `PermissionError [WinError 10013]` during the outbound HTTPS socket connection to `database.lichess.org`. No additional archive bytes or accepted records were obtained in that attempt. The ingestion and report commands are runnable in a network-enabled local PowerShell session; the SQL assertion above verifies the final row count.

Fixture tests validate incremental append, deduplication, safe resume/restart behavior, reporting, and exact-target logic. Fixture results are not Lichess research data. The real sample remains 425 games until the archive download can run from a network-enabled process.

This dataset alone does not establish a Chess.com rating mapping, universal ability scale, Maia rating conversion, or validity of ChessCard's six chess attributes.
