import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const page = await readFile(new URL('../app/page.tsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../app/styles.css', import.meta.url), 'utf8');

test('Rapid count choices, default, and request payload are explicit', () => {
  assert.match(page, /const COUNTS = \[50, 75, 100, 150, 200\]/);
  assert.match(page, /useState\(100\)/);
  assert.match(page, /max_games: count/);
  assert.match(page, /Game type: Rapid/);
  assert.match(page, /Only Rapid games are analyzed\. Blitz, Bullet and Daily games are excluded\./);
});

test('real progress states, cancellation, retry, and attribute evidence are represented', () => {
  for (const stage of ['retrieving', 'selecting', 'analyzing', 'scoring', 'card']) assert.ok(page.includes(stage));
  assert.match(page, /job\?\.completed != null/);
  assert.match(page, /job\.total/);
  assert.match(page, /Cancel analysis/);
  assert.match(page, /Try again/);
  assert.match(page, /aria-live="polite"/);
  assert.match(page, /aria-pressed=\{active\}/);
  assert.match(page, /interval_95/);
  assert.match(page, /definition\.limitation/);
  assert.match(page, /DECISIONS BY GAME PHASE/);
});

test('PNG export is wired to the displayed card at high resolution', () => {
  assert.match(page, /toPng\(target/);
  assert.match(page, /DOWNLOAD TECHNICAL REPORT/);
  assert.match(page, /pixelRatio: 3/);
  assert.match(page, /link\.download = `chesscard-/);
  assert.match(page, /link\.click\(\)/);
});

test('responsive and reduced-motion rules are present', () => {
  assert.match(styles, /@media\(max-width:760px\)/);
  assert.match(styles, /@media\(max-width:430px\)/);
  assert.match(styles, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(page, /aria-label="Technical attribute evidence"/);
});

test('Analysis Room uses real backend activity and independent sourced facts', () => {
  assert.match(page, /THE ANALYSIS ROOM/);
  assert.match(page, /positions_evaluated/);
  assert.match(page, /<LiveBoard fen=\{position\?\.fen\}/);
  assert.match(page, /PRELIMINARY PROFILE/);
  assert.match(page, /DID YOU KNOW\?/);
  assert.match(page, /window\.setInterval/);
  assert.match(page, /Previous chess fact/);
  assert.match(page, /chesscard-active-job/);
  assert.match(page, /position_history/);
  assert.match(page, /Previous processed position/);
  assert.match(page, /Next processed position/);
  assert.match(styles, /\.analysis-room/);
  assert.match(styles, /\.live-board/);
});

test('engine-loss evidence is separated from calibrated player card', () => {
  assert.ok(page.includes(`Calibration unavailable ${String.fromCharCode(0x2014)} provisional profile.`));
  assert.match(page, /TECHNICAL ANALYSIS REPORT/);
  assert.match(page, /mean expected-score loss/);
  assert.match(page, /expected-score percentage points/);
  assert.match(page, /games with eligible positions/);
  assert.doesNotMatch(page, /loss\.toFixed\(1\)}%/);
  assert.match(page, /cardReady \? <div className="player-card calibrated-card"/);
});
