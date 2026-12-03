# Frontend design and UX review

## Implemented design

ChessCard uses an editorial chess identity: deep forest ink, warm paper, restrained brass accents, a serif display face paired with compact system sans/mono text, and a chessboard still-life illustration. The card has a separate compositional hierarchy for player, rating context, six evidence descriptors and game count. The profile uses progressive disclosure: the six concise rows remain scannable, while selection reveals definitions, sampled moves, outcome context, position signals, sample coverage, uncertainty and limitations.

The entry page presents the Rapid-only restriction and five game-count choices before submission. Job feedback uses actual backend stages and completed game counts. Error, cancelled, insufficient-history and completed states are distinct. No fake percentage animation is used. The interface uses native form controls, visible keyboard focus, semantic labels/status regions and `prefers-reduced-motion` rules. PNG export captures the card element at 3× resolution, after browser fonts are ready; it uses only local system fonts so the image does not rely on third-party font requests.

## Evaluation performed in this workspace

- Next.js production build and six frontend contract tests passed.
- The production page and FastAPI health endpoint both returned HTTP 200 locally.
- A headless Chromium render was inspected at desktop and mobile dimensions. The first mobile render showed a grid overflow; the hero track was changed to a zero-minimum single column. At a 390 CSS-pixel viewport, the final DOM reported `documentElement.scrollWidth === innerWidth` (390 px), and the input, 50/75/100/150/200 controls, Rapid notice and submit action fit the viewport.
- The frontend was exercised through username entry, submit, CORS and live polling against the real local API. It displayed the actual endpoint/network failure after three attempts. No successful live profile was fabricated. A separate completed 50-game job is now present in local SQLite; its persisted result is displayed through a provisional-profile gate and a separate technical report.
- The desktop and mobile entry composition were visually reviewed from browser screenshots.

## Not validated here

- No participant sessions, preference tests, or expert product-design review were available. Visual inspection is not evidence that the interface is enjoyable or usable for every audience.
- No axe/WAVE or full screen-reader audit was installed. Keyboard semantics and focus/reduced-motion behavior were reviewed in code, not fully certified.
- Stockfish 19 is now installed and its UCI handshake and a real-position evaluation pass. The saved 50-game analysis is available, but no calibrated player card is generated because calibration is unavailable. The technical-report PNG export is implemented and production-compiled; pixel-level inspection of the exported PNG and final report at mobile/desktop sizes remains unverified in a browser automation session.

## Follow-up acceptance session

For a full design validation session, ask a small set of new and experienced players to complete: choose a sample size, explain what Rapid filtering means, start an analysis, find an attribute's evidence and limitation, interpret the uncertainty, and download the card. Observe task errors and wording comprehension without steering participants. Check screenshots at 320, 390, 768, 1024 and 1440 CSS pixels; test keyboard-only operation, zoom/reflow, contrast and reduced motion. Revise based on observed problems rather than preference claims alone.
