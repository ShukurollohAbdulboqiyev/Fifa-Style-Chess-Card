'use client';

import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';

type Stage = { id: string; label: string; status: 'pending' | 'active' | 'complete' };
type Evidence = {
  mean_loss_percentage_points: number | null;
  interval_95: number[] | null;
  interval_95_percentage_points?: number[] | null;
  positions: number;
  eligible_games: number;
  /** Historical field: unique eligible games, never statistical independence. */
  independent_games?: number;
  opponents: number;
  evidence_status: string;
  game_outcomes?: { wins: number; draws: number; losses: number };
  context_metrics?: Record<string, number | null>;
  position_difficulty_context?: Record<string, number | null>;
  rated_games?: number;
  rated_opponents?: number;
  interval_method?: string;
  uncertainty?: { status: string; identifiable_opponent_clusters: number; eligible_games: number; limitation: string | null };
  note?: string;
};
type Attribute = {
  score: number | null;
  status: string;
  definition: { title: string; definition: string; eligibility: string; evidence: string; limitation: string };
  evidence: Evidence;
  sample: { game_index: number; ply: number; phase: string; played_move: string; best_move: string; expected_score_loss: number; loss_cp: number; best_cp?: number; played_cp?: number; best_depth?: number; played_depth?: number; best_nodes?: number; played_nodes?: number }[];
};
type TechnicalReport = {
  status: string;
  score_model: string;
  positions_analyzed: number;
  classified_positions: number;
  unclassified_positions: number;
  family_priority: string[];
  primary_family_counts: Record<string, number>;
  attributes: Record<string, Attribute>;
  move_labels: Record<string, number>;
  phases: Record<string, { positions: number; evidence: Evidence }>;
  engine?: Record<string, unknown> | null;
  evidence: Record<string, any>[];
};
type Result = {
  username: string;
  requested_games: number;
  games_analyzed: number;
  games_rejected?: number;
  data_quality_errors?: { game_index: number; error: string }[];
  insufficient_sample: boolean;
  sample_notice: string | null;
  availability_note: string | null;
  player_moves: number;
  rating_context: { median_rating: number | null; rated_games: number; games_without_rating: number; rating_type: string };
  player_card?: { status: string; message: string; overall: number | null; attributes: Record<string, number> | null; confidence: unknown; playing_style: string | null };
  technical_report?: TechnicalReport;
  /** Read compatibility for completed jobs created before the report/card split. */
  overall?: number | null;
  overall_status?: string;
  attributes?: Record<string, Attribute>;
  move_labels?: Record<string, number>;
  phases?: Record<string, { positions: number; evidence: Evidence }>;
  score_model?: string;
  engine?: Record<string, unknown> | null;
  evidence?: Record<string, any>[];
  primary_family_counts?: Record<string, number>;
  calibration: { status: string; reason: string };
};
type Job = {
  id: string;
  username?: string;
  status: string;
  progress?: number;
  completed?: number;
  total?: number;
  games_selected?: number;
  requested_games?: number;
  stage?: string;
  stages?: Stage[];
  current_message?: string;
  positions_total?: number;
  positions_evaluated?: number;
  elapsed_seconds?: number;
  estimated_remaining_seconds?: number | null;
  live?: {
    state?: string; fen?: string; ply?: number; total_plies?: number; move_number?: number;
    side_to_move?: string; san?: string; uci?: string; best_move?: string;
    evaluation_loss?: number; depth?: number; nodes?: number; engine_nodes?: number;
    engine_search_calls?: number; engine_elapsed_seconds?: number; engine_version?: string;
    game?: { index?: number; white?: string; black?: string; white_rating?: number | null;
      black_rating?: number | null; result?: string; player_color?: string; opponent?: string };
  };
  games_completed_feed?: { id?: string; index?: number; white?: string; black?: string; white_rating?: number | null; black_rating?: number | null; opponent?: string; opponent_rating?: number | null;
    result?: string; player_result?: string; player_moves?: number; cache_hit?: boolean }[];
  position_history?: { game?: { index?: number; white?: string; black?: string; player_color?: string };
    fen?: string; ply?: number; move_number?: number; san?: string; uci?: string; best_move?: string;
    evaluation_loss?: number; depth?: number; nodes?: number; engine_version?: string }[];
  preliminary?: Record<string, { positions: number; mean_loss_percentage_points: number | null;
    eligible_games?: number; independent_games?: number; opponents: number }>;
  result?: Result;
  error?: string;
};

const FACTS = [
  { category: 'RULES', text: 'Stalemate is a draw: the side to move has no legal move, but its king is not in check.', source: 'FIDE Laws of Chess, Article 5.2.1', url: 'https://handbook.fide.com/chapter/e012023' },
  { category: 'HISTORY', text: 'The 1886 Steinitz–Zukertort match was played across New York, St. Louis and New Orleans.', source: 'Chess Notes: Steinitz v Zukertort', url: 'https://www.chesshistory.com/winter/extra/rules.html' },
  { category: 'STRATEGY', text: 'An outpost is a square—often supported by a pawn—where a piece can be placed beyond the opponent’s easy pawn challenge.', source: 'Lichess Practice: chess concepts', url: 'https://lichess.org/practice' },
  { category: 'TACTICS', text: 'A zwischenzug is an in-between move inserted before an expected reply, often changing the tactical outcome.', source: 'Lichess Practice: tactical themes', url: 'https://lichess.org/practice' },
  { category: 'RULES', text: 'Castling is a single legal move that relocates both king and rook, subject to the castling conditions.', source: 'Chess.com Help Center: Castling', url: 'https://support.chess.com/en/articles/8557430-how-do-i-castle-on-chess-com' },
  { category: 'STRATEGY', text: 'A pawn island is a contiguous group of pawns on neighboring files; gaps between groups create separate islands.', source: 'Lichess Practice: chess concepts', url: 'https://lichess.org/practice' },
  { category: 'TACTICS', text: 'Deflection draws a defending piece away from a square, rank, file or duty it needs to protect.', source: 'Lichess Practice: tactical themes', url: 'https://lichess.org/practice' },
  { category: 'HISTORY', text: 'The first match explicitly contracted as a contest for the World Championship was Steinitz–Zukertort in 1886.', source: 'Edward Winter, Early Uses of “World Chess Champion”', url: 'https://www.chesshistory.com/winter/extra/champion.html' },
];

const PIECES: Record<string, number> = { K: 9812, Q: 9813, R: 9814, B: 9815, N: 9816, P: 9817, k: 9818, q: 9819, r: 9820, b: 9821, n: 9822, p: 9823 };

function LiveBoard({ fen, color, uci }: { fen?: string; color?: string; uci?: string }) {
  const rows = fen?.split(' ')[0]?.split('/') ?? [];
  const black = color === 'Black';
  const boardRows = black ? [...rows].reverse() : rows;
  const moveFrom = uci?.slice(0, 2);
  const moveTo = uci?.slice(2, 4);
  if (!rows.length) return <div className="live-board-empty">The first analyzed position will appear here.</div>;
  return <div className={`live-board ${black ? 'flipped' : ''}`} role="img" aria-label={`${color ?? 'Current'} perspective live chess position`}>
    {boardRows.flatMap((row, rowIndex) => {
      const squares: string[] = [];
      for (const token of row) {
        if (/\d/.test(token)) squares.push(...Array(Number(token)).fill(''));
        else squares.push(token);
      }
      const oriented = black ? [...squares].reverse() : squares;
      return oriented.map((piece, fileIndex) => {
        const file = black ? 7 - fileIndex : fileIndex;
        const rank = black ? rowIndex + 1 : 8 - rowIndex;
        const coordinate = `${'abcdefgh'[file]}${rank}`;
        const light = (file + rank) % 2 === 1;
        const highlight = coordinate === moveFrom || coordinate === moveTo;
        return <span className={`board-square ${light ? 'light' : 'dark'} ${highlight ? 'last-move' : ''}`} key={coordinate}>
          {file === 0 && <i>{rank}</i>}{rank === (black ? 8 : 1) && <small>{'abcdefgh'[file]}</small>}
          {piece && <b aria-hidden="true">{String.fromCodePoint(PIECES[piece])}</b>}
        </span>;
      });
    })}
  </div>;
}

function RoomBoard({ job }: { job: Job }) {
  const history = job.position_history ?? [];
  const [viewKey, setViewKey] = useState<string | null>(null);
  const selectedIndex = viewKey == null ? history.length : history.findIndex(item => `${item.game?.index}-${item.ply}` === viewKey);
  const selected = selectedIndex >= 0 && selectedIndex < history.length ? history[selectedIndex] : null;
  const position = selected ?? job.live;
  const liveMode = !selected;
  const livePositionIndex = history.length + (job.live?.state === 'searching' ? 1 : 0);
  function previous() {
    if (!history.length) return;
    const index = viewKey == null ? history.length - 1 : Math.max(0, selectedIndex - 1);
    const item = history[index];
    setViewKey(`${item.game?.index}-${item.ply}`);
  }
  function next() {
    if (viewKey == null) return;
    const nextItem = history[selectedIndex + 1];
    if (!nextItem) { setViewKey(null); return; }
    setViewKey(`${nextItem.game?.index}-${nextItem.ply}`);
  }
  return <div className="board-explorer board-and-context">
    <LiveBoard fen={position?.fen} color={position?.game?.player_color} uci={position?.uci} />
    <div className="live-move-context"><span className="fact-category">{liveMode ? (job.live?.state === 'searching' ? 'ENGINE SEARCH IN PROGRESS' : 'LIVE POSITION') : 'PROCESSED POSITION · HISTORY'}</span><strong>{position?.move_number ? `${position.move_number}. ` : ''}{position?.san ?? 'Waiting for first position'}</strong><span>{position?.game?.white ?? 'White'} vs {position?.game?.black ?? 'Black'}</span><span>{position?.game?.player_color ? `${position.game.player_color} to move` : 'Position appears when analysis begins'}</span><span>{position?.best_move ? `Engine choice: ${position.best_move}` : 'Candidate move not available yet'}</span><span>{position?.depth ? `Depth ${position.depth} · ${Number(position.nodes ?? 0).toLocaleString()} nodes` : 'Search depth appears after a position completes'}</span>{position?.evaluation_loss != null && <span>Expected-score change {(position.evaluation_loss * 100).toFixed(2)} pp</span>}</div>
    <div className="board-navigation"><button type="button" onClick={previous} disabled={!history.length} aria-label="Previous processed position">← Previous</button><span>{liveMode ? `Live · ${livePositionIndex} positions in room` : `Position ${selectedIndex + 1} of ${history.length}`}</span><button type="button" onClick={next} disabled={liveMode} aria-label="Next processed position">Next →</button></div>
  </div>;
}

function ChessFact() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [remaining, setRemaining] = useState(30);
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  const exhausted = seen.size >= FACTS.length;
  useEffect(() => {
    if (paused || exhausted) return;
    const timer = window.setInterval(() => setRemaining(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [paused, exhausted]);
  useEffect(() => {
    if (remaining !== 0) return;
    const next = FACTS.findIndex((_, candidate) => !seen.has(candidate));
    if (next < 0) { setPaused(true); setRemaining(30); return; }
    setIndex(next);
    setSeen(previous => new Set(previous).add(next));
    setRemaining(30);
  }, [remaining, seen]);
  function move(delta: number) {
    const next = (index + delta + FACTS.length) % FACTS.length;
    setIndex(next);
    setSeen(previous => new Set(previous).add(next));
    setRemaining(30);
  }
  const fact = FACTS[index];
  return <section className="fact-room" aria-label="Did you know? chess facts">
    <div className="fact-index"><span>DID YOU KNOW?</span><b>{String(index + 1).padStart(2, '0')} / {String(FACTS.length).padStart(2, '0')}</b></div>
    <span className="fact-category">{fact.category}</span>
    <p>{fact.text}</p>
    <a href={fact.url} target="_blank" rel="noreferrer">Source: {fact.source} ↗</a>
    <div className="fact-controls"><button type="button" onClick={() => move(-1)} aria-label="Previous chess fact">←</button><button type="button" onClick={() => setPaused(value => !value)} disabled={exhausted && paused}>{exhausted ? 'Facts viewed' : paused ? 'Resume' : 'Pause'}</button><button type="button" onClick={() => move(1)} aria-label="Next chess fact">→</button><span>{exhausted ? 'All facts shown this session' : paused ? 'Paused' : `Next fact in ${remaining}s`}</span></div>
    <div className="fact-timer" aria-hidden="true"><i style={{ width: `${(remaining / 30) * 100}%` }} /></div>
  </section>;
}

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000';
const COUNTS = [50, 75, 100, 150, 200];
const ATTRIBUTE_NAMES: Record<string, string> = { attack: 'Attack', defense: 'Defense', calculation: 'Calculation', strategy: 'Strategy', intuition: 'Intuition proxy', technique: 'Technique' };
function durationLabel(seconds?: number | null) {
  if (seconds == null || !Number.isFinite(seconds)) return 'Calculating estimate…';
  const safe = Math.max(0, Math.round(seconds));
  return safe < 60 ? `about ${safe}s` : `about ${Math.floor(safe / 60)}m ${safe % 60}s`;
}
const METRIC_LABELS: Record<string, string> = {
  pressure_increased_positions: 'Positions where king-zone pressure increased',
  mean_opponent_king_pressure_change: 'Mean change in opponent king-zone pressure',
  positions_reducing_own_king_pressure: 'Positions reducing own king pressure',
  mean_own_king_pressure_reduced: 'Mean own king-pressure reduction',
  candidate_positions_with_at_least_50cp_loss: 'Candidate decisions with at least 50 cp engine loss',
  forcing_best_moves: 'Forcing engine choices',
  relative_center_control: 'Mean change in relative center control',
  relative_piece_activity: 'Mean change in relative piece activity',
  player_pawn_islands: 'Mean change in player pawn islands',
  player_doubled_pawns: 'Mean change in doubled pawns',
  player_isolated_pawn_files: 'Mean change in isolated pawn files',
  mean_top_three_candidate_span: 'Mean expected-score span among top three candidates',
  positions_with_three_candidates: 'Positions with three candidate moves',
  clear_conversion_positions: 'Clear conversion positions',
  clear_inferior_technical_positions: 'Clear inferior technical positions',
  tactical_candidate_positions: 'Forcing candidate positions',
  mean_top_three_engine_candidate_span: 'Mean top-three candidate spread',
  mean_engine_search_disagreement: 'Mean search disagreement',
  mean_checking_options: 'Mean checking options available',
  mean_capture_options: 'Mean capture options available',
};
const ELIGIBILITY_FALLBACK: Record<string, string> = {
  attack: 'Opponent king-zone pressure was at least two attacked squares. Each move belongs to only one primary evidence family.',
  defense: 'The player was in check, the player king zone had at least two attacked squares, or the engine expected score was at most 0.20 outside the endgame. Opponent king pressure alone is not defense.',
  calculation: 'The engine best move was forcing, or the position offered at least two checking moves or at least two captures. This broad gate is provisional.',
  strategy: 'Middlegame non-forcing decisions remaining after higher-priority evidence families.',
  intuition: 'Quiet non-opening positions with at least three engine candidates whose top-three expected-score spread was at most 0.04, after higher-priority families.',
  technique: 'Endgame positions where the engine expected score was at least 0.80 or at most 0.20.',
};
const ATTRS = [
  ['attack', 'ATK', '♜'], ['defense', 'DEF', '♖'], ['calculation', 'CAL', '♘'],
  ['strategy', 'STR', '♗'], ['intuition', 'INT', '♙'], ['technique', 'TEC', '♔'],
] as const;

export default function Home() {
  const [username, setUsername] = useState('');
  const [count, setCount] = useState(100);
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedAttribute, setSelectedAttribute] = useState('attack');
  const [downloadError, setDownloadError] = useState('');
  const cardRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLElement>(null);
  const result = job?.result;
  const technicalReport: TechnicalReport | null = result?.technical_report ?? (result?.attributes ? {
    status: 'Historical descriptive engine evidence; not calibrated',
    score_model: result.score_model ?? 'Legacy descriptive engine evidence',
    positions_analyzed: result.player_moves,
    classified_positions: Object.values(result.primary_family_counts ?? {}).reduce((sum, value) => sum + value, 0),
    unclassified_positions: Math.max(0, result.player_moves - Object.values(result.primary_family_counts ?? {}).reduce((sum, value) => sum + value, 0)),
    family_priority: ['defense', 'attack', 'calculation', 'technique', 'intuition', 'strategy'],
    primary_family_counts: result.primary_family_counts ?? {},
    attributes: result.attributes,
    move_labels: result.move_labels ?? {},
    phases: result.phases ?? {},
    engine: result.engine,
    evidence: result.evidence ?? [],
  } : null);
  const playerCard = result?.player_card ?? {
    status: 'unavailable', message: 'Calibration unavailable — provisional profile.',
    overall: null, attributes: null, confidence: null, playing_style: null,
  };
  const cardReady = Boolean(result?.calibration.status === 'validated'
    && playerCard.status === 'calibrated'
    && typeof playerCard.overall === 'number'
    && playerCard.attributes
    && ATTRS.every(([key]) => typeof playerCard.attributes?.[key] === 'number'));

  useEffect(() => {
    const savedId = window.localStorage.getItem('chesscard-active-job');
    if (!savedId) return;
    let active = true;
    fetch(`${API}/api/jobs/${savedId}`, { cache: 'no-store' }).then(async response => {
      if (!response.ok) throw new Error('Saved analysis is no longer available.');
      const state: Job = await response.json();
      if (!active) return;
      setJob(state);
      if (state.username) setUsername(state.username);
      if (state.requested_games) setCount(state.requested_games);
    }).catch(() => {
      if (active) window.localStorage.removeItem('chesscard-active-job');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!job?.id || !['queued', 'running'].includes(job.status)) return;
    let active = true;
    let inFlight = false;
    async function refresh() {
      if (inFlight) return;
      inFlight = true;
      try {
        const response = await fetch(`${API}/api/jobs/${job!.id}`, { cache: 'no-store' });
        const state: Job = await response.json();
        if (!response.ok) throw new Error(state.error ?? 'Could not retrieve analysis status.');
        if (active) setJob(state);
      } catch (error) {
        if (active) setJob(current => current ? ({ ...current, status: 'failed', error: error instanceof Error ? error.message : 'Could not retrieve analysis status.' }) : null);
      } finally { inFlight = false; }
    }
    void refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [job?.id, job?.status]);

  async function analyze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setJob(null);
    setDownloadError('');
    try {
      const response = await fetch(`${API}/api/analyze`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), max_games: count }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Could not start analysis.');
      window.localStorage.setItem('chesscard-active-job', body.job_id);
      setJob({ id: body.job_id, status: 'queued', requested_games: count, progress: 0 });
    } catch (error) {
      setJob({ id: '', status: 'failed', error: error instanceof Error ? error.message : 'The request failed.' });
    } finally {
      setLoading(false);
    }
  }

  async function cancel() {
    if (!job?.id) return;
    try { await fetch(`${API}/api/jobs/${job.id}/cancel`, { method: 'POST' }); }
    catch { /* The active job will report whether cancellation reached the server. */ }
  }

  async function download() {
    const target = cardReady ? cardRef.current : reportRef.current;
    if (!target) return;
    setDownloadError('');
    try {
      await document.fonts.ready;
      const data = await toPng(target, {
        pixelRatio: 3, cacheBust: true,
        backgroundColor: '#18241d',
        filter: node => !(node instanceof HTMLElement && node.dataset.exportSkip === 'true'),
      });
      const link = document.createElement('a');
      link.href = data;
      link.download = `chesscard-${(result?.username ?? username).toLowerCase()}-${cardReady ? 'player-card' : 'technical-report'}.png`;
      link.click();
    } catch (error) {
      setDownloadError(error instanceof Error ? `PNG export failed: ${error.message}` : 'PNG export failed.');
    }
  }

  function downloadTechnicalJson() {
    if (!result || !technicalReport) return;
    const contents = JSON.stringify({
      username: result.username,
      games_analyzed: result.games_analyzed,
      player_moves: result.player_moves,
      rating_context: result.rating_context,
      calibration: result.calibration,
      technical_report: technicalReport,
    }, null, 2);
    const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `chesscard-${result.username.toLowerCase()}-technical-report.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const currentAttribute = technicalReport?.attributes[selectedAttribute];
  const intervalPp = currentAttribute?.evidence.interval_95_percentage_points
    ?? currentAttribute?.evidence.interval_95?.map(value => value * 100)
    ?? null;
  const busy = loading || job?.status === 'queued' || job?.status === 'running';

  return (
    <main className="site-shell">
      <header className="masthead">
        <a className="wordmark" href="#top" aria-label="ChessCard home"><span className="wordmark-piece">♞</span><span>CHESS<span className="wordmark-accent">CARD</span></span></a>
        <div className="masthead-meta"><span>YOUR GAME, IN PROFILE</span><span className="meta-divider">/</span><span>INDEPENDENT RAPID ANALYSIS</span></div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <div className="kicker"><span className="kicker-rule" /> A CLOSER LOOK AT YOUR PLAY</div>
          <h1>Read your<br /><em>game.</em></h1>
          <p className="hero-lede">A considered profile of the decisions behind your recent Rapid games. Real positions, Stockfish analysis, and clear evidence for every insight.</p>
          <form className="analyze-form" onSubmit={analyze}>
            <label className="field-label" htmlFor="username">CHESS.COM USERNAME</label>
            <div className="username-field"><span aria-hidden="true">chess.com /</span><input id="username" name="username" autoComplete="off" value={username} onChange={event => setUsername(event.target.value)} placeholder="username" pattern="[A-Za-z0-9_\-]+" maxLength={50} required disabled={busy} /><span className="field-check" aria-hidden="true">↗</span></div>
            <fieldset className="game-choice" disabled={busy}>
              <legend>NUMBER OF GAMES <span>UP TO THE MOST RECENT RAPID GAMES</span></legend>
              <div className="choice-row" role="group" aria-label="Select maximum number of games">
                {COUNTS.map(value => <button key={value} type="button" className={count === value ? 'count-option selected' : 'count-option'} aria-pressed={count === value} onClick={() => setCount(value)}>{value}</button>)}
              </div>
            </fieldset>
            <div className="rapid-note"><span className="rapid-mark">♞</span><div><strong>Game type: Rapid</strong><span>Only Rapid games are analyzed. Blitz, Bullet and Daily games are excluded.</span></div></div>
            <button className="submit-button" type="submit" disabled={busy || !username.trim()}>{busy ? 'ANALYSIS IN PROGRESS' : 'ANALYZE MY GAMES'} <span aria-hidden="true">↗</span></button>
          </form>
          <div className="trust-line"><span>MAX {count} GAMES</span><i>·</i><span>STOCKFISH ENGINE</span><i>·</i><span>NO ACCOUNT ACCESS</span></div>
        </div>
        <div className="hero-still-life" aria-hidden="true">
          <div className="still-life-board"><span>♜</span><span>♟</span><span>♞</span><span>♙</span><span>♗</span><span>♚</span><span>♕</span><span>♖</span></div>
          <div className="still-life-ring ring-one" /><div className="still-life-ring ring-two" />
          <div className="hero-index"><span>CC</span><b>01</b></div>
          <div className="hero-caption">EACH MOVE<br />LEAVES A TRACE.</div>
        </div>
      </section>

      {busy && <section className="analysis-progress" aria-live="polite" aria-label="Analysis progress">
        <div className="progress-intro"><div><div className="kicker"><span className="kicker-rule" /> LIVE ANALYSIS</div><h2>Following the game.</h2><p>{job?.current_message ?? 'Starting the analysis job…'}</p></div><div className="progress-count">{job?.completed != null && job.total ? <><b>{job.completed}</b><span> / {job.total} games</span></> : job?.games_selected != null ? <><b>{job.games_selected}</b><span> games selected</span></> : <><b>—</b><span> Rapid games selected</span></>}</div></div>
        <ol className="stage-list">{(job?.stages ?? [
          { id: 'retrieving', label: 'Retrieving games', status: 'active' as const },
          { id: 'selecting', label: 'Selecting eligible Rapid games', status: 'pending' as const },
          { id: 'analyzing', label: 'Analyzing positions with Stockfish', status: 'pending' as const },
          { id: 'scoring', label: 'Calculating the six attributes', status: 'pending' as const },
          { id: 'card', label: 'Generating the player card', status: 'pending' as const },
        ]).map((stage, index) => <li className={`stage ${stage.status}`} key={stage.id}><span className="stage-number">{stage.status === 'complete' ? '✓' : `0${index + 1}`}</span><span>{stage.label}</span><i aria-hidden="true" /></li>)}</ol>
        <div className="progress-bottom"><span>Progress reflects completed archive, game, and scoring work.</span><button type="button" className="text-button" onClick={cancel}>Cancel analysis</button></div>
      </section>}

      {busy && job && <section className="analysis-room" aria-label="Interactive Analysis Room">
        <div className="room-heading"><div><div className="kicker"><span className="kicker-rule" /> THE ANALYSIS ROOM</div><h2>Stay close to the board.</h2><p>Live details come from completed backend work. The chess fact timer runs independently.</p></div><div className="room-time"><span>ELAPSED</span><strong>{durationLabel(job?.elapsed_seconds).replace('about ', '')}</strong><span>EST. REMAINING</span><strong>{durationLabel(job?.estimated_remaining_seconds)}</strong></div></div>
        <div className="room-progress-meta"><span>{job?.stage === 'analyzing' ? 'Stockfish position analysis' : job?.current_message ?? 'Preparing the analysis'}</span><b>{job?.progress ?? 0}%</b></div>
        <div className="room-progress-track" role="progressbar" aria-label="Actual analysis progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={job?.progress ?? 0}><i style={{ width: `${job?.progress ?? 0}%` }} /></div>
        <div className="room-grid">
          <div className="room-board-panel">
            <div className="room-board-meta"><span>LIVE POSITION</span><b>{job?.live?.game?.white ?? 'White'} {job?.live?.game?.white_rating ? `(${job.live.game.white_rating})` : ''} <i>vs</i> {job?.live?.game?.black ?? 'Black'} {job?.live?.game?.black_rating ? `(${job.live.game.black_rating})` : ''}</b></div>
            <RoomBoard job={job!} />
            <div className="board-caption"><span>Game {job?.live?.game?.index ?? '—'} · ply {job?.live?.ply ?? '—'} / {job?.live?.total_plies ?? '—'}</span><span>{job?.live?.evaluation_loss != null ? `Expected-score change ${(job.live.evaluation_loss * 100).toFixed(2)} pp` : 'Evaluation follows the search'}</span></div>
          </div>
          <aside className="room-side-panel">
            <div className="room-stat-grid"><div><span>GAMES</span><b>{job?.completed ?? 0} / {job?.games_selected ?? job?.total ?? '—'}</b></div><div><span>POSITIONS EVALUATED</span><b>{(job?.positions_evaluated ?? 0).toLocaleString()} / {(job?.positions_total ?? 0).toLocaleString()}</b></div><div><span>ENGINE NODES SEARCHED</span><b>{(job?.live?.engine_nodes ?? 0).toLocaleString()}</b></div><div><span>ENGINE SPEED · AGGREGATE</span><b>{job?.live?.engine_elapsed_seconds ? `${((job.live.engine_nodes ?? 0) / job.live.engine_elapsed_seconds / 1_000_000).toFixed(2)} Mn/s` : 'Not available yet'}</b></div><div><span>ENGINE</span><b>{job?.live?.engine_version ?? 'Starting Stockfish'}</b></div></div><p className="engine-stat-note">Node and speed totals include completed searches only; they do not stream unfinished search counters.</p>
            <div className="preliminary-panel"><div className="preliminary-heading"><span>PRELIMINARY PROFILE</span><b>NOT FINAL</b></div><p>Descriptive engine-loss evidence from games already processed. These are not ability ratings.</p><div className="preliminary-list">{Object.entries(ATTRIBUTE_NAMES).map(([key, label]) => { const evidence = job?.preliminary?.[key]; return <div key={key}><span>{label}</span>{evidence?.positions ? <><b>{evidence.mean_loss_percentage_points?.toFixed(2)} pp</b><small>{evidence.positions} positions · {evidence.eligible_games ?? evidence.independent_games} games with eligible positions</small></> : <b className="insufficient-text">Insufficient evidence</b>}</div>; })}</div></div>
          </aside>
        </div>
        <div className="room-bottom-grid"><section className="game-feed"><div className="room-section-heading"><span>RECENTLY COMPLETED GAMES</span><b>{job?.games_completed_feed?.length ?? 0}</b></div>{job?.games_completed_feed?.length ? [...job.games_completed_feed].reverse().map((game, index) => <div className="feed-row" key={`${game.id ?? game.index}-${index}`}><span>{game.white ?? 'White'}{game.white_rating ? ` (${game.white_rating})` : ''} <i>vs</i> {game.black ?? 'Black'}{game.black_rating ? ` (${game.black_rating})` : ''}</span><b>{game.result ?? '—'}</b><small>{game.player_moves ?? 0} player moves · analyzed{game.cache_hit ? ' · cached' : ''}</small></div>) : <p className="empty-feed">Completed games will appear here as real analysis finishes.</p>}</section><ChessFact /></div>
      </section>}

      {job?.status === 'failed' && <section className="message-panel error-panel" role="alert"><div><span className="message-mark">!</span><div><h2>We couldn’t complete the analysis.</h2><p>{job.error}</p></div></div><div><button className="text-button" type="button" onClick={() => setJob(null)}>Dismiss</button><button className="text-button" type="button" onClick={() => document.querySelector<HTMLFormElement>('.analyze-form')?.requestSubmit()}>Try again</button></div></section>}
      {job?.status === 'cancelled' && <section className="message-panel" role="status"><div><span className="message-mark">Ⅱ</span><div><h2>Analysis cancelled.</h2><p>Your completed game work is cached. Start again to resume with the same games.</p></div></div><button className="text-button" type="button" onClick={() => document.querySelector<HTMLFormElement>('.analyze-form')?.requestSubmit()}>Try again</button></section>}

      {result && <section className="profile-section" aria-labelledby="profile-title">
        <div className="profile-heading"><div><div className="kicker"><span className="kicker-rule" /> ANALYSIS COMPLETE</div><h2 id="profile-title">A portrait of your play.</h2><p>{cardReady ? 'Calibrated profile and supporting engine evidence.' : 'The technical evidence is available; calibrated chess-ability ratings are not.'}</p></div><button className="export-button" type="button" onClick={download}>{cardReady ? 'DOWNLOAD PLAYER CARD' : 'DOWNLOAD TECHNICAL REPORT'} <span aria-hidden="true">?</span></button></div>
        {(result.availability_note || result.sample_notice) && <div className={`availability-note ${result.insufficient_sample ? 'insufficient' : ''}`} role="status"><span>i</span><div><p>{[result.availability_note, result.sample_notice].filter(Boolean).join(' ')}</p>{(result.data_quality_errors?.length ?? 0) > 0 && <details className="quality-details"><summary>View rejected-game details</summary><ul>{result.data_quality_errors?.map(item => <li key={item.game_index}>{item.error}</li>)}</ul></details>}</div></div>}
        <section className="player-card-area" aria-label="Final ChessCard">
          {cardReady ? <div className="player-card calibrated-card" ref={cardRef} aria-label={`Calibrated ChessCard for ${result.username}`}>
            <div className="card-texture" aria-hidden="true" /><div className="card-header"><div className="card-brand"><span>?</span> CHESSCARD</div><span className="card-kind">CHESS.COM RAPID</span></div>
            <div className="card-player"><span>CALIBRATED PLAYER PROFILE</span><h3>{result.username}</h3></div>
            <div className="card-rating-row"><div className="card-rating"><strong>{playerCard.overall}</strong><span>OVERALL<br />0–100</span></div><div className="card-rating-context"><span>CHESS.COM RAPID</span><strong>{result.rating_context.median_rating ?? '?'}</strong><small>MEDIAN ? {result.rating_context.rated_games} RATED GAMES</small></div></div>
            <div className="card-attributes">{ATTRS.map(([key, short, symbol]) => <div className="card-attribute" key={key}><span className="card-attr-symbol">{symbol}</span><span className="card-attr-label">{short}</span><strong>{playerCard.attributes![key]}</strong><small>ABILITY</small></div>)}</div>
            <div className="card-footer"><span>{result.games_analyzed} RAPID GAMES ANALYZED</span><span>CALIBRATION VALIDATED</span></div>
          </div> : <div className="provisional-profile" aria-label="Provisional player profile">
            <span className="profile-seal" aria-hidden="true">♞</span><div><span className="detail-label">PLAYER CARD · CALIBRATION STATUS</span><h3>{result.username}</h3><strong>Calibration unavailable — provisional profile.</strong><p>No 0–100 ability attributes or Overall are shown because a platform-appropriate reference population and held-out validation are not available. The analysis below is a technical report, not a finished player card.</p><div className="provisional-meta"><span><b>{result.games_analyzed}</b> Rapid games analyzed</span><span><b>{result.rating_context.median_rating ?? '?'}</b> median Chess.com Rapid rating</span><span><b>{result.rating_context.rated_games}</b> games with player rating</span></div></div>
          </div>}
        </section>
        <section className="technical-report" ref={reportRef} aria-labelledby="technical-report-title">
          <div className="report-heading"><div><div className="kicker"><span className="kicker-rule" /> TECHNICAL ANALYSIS REPORT</div><h3 id="technical-report-title">Engine evidence, with units.</h3><p>Expected-score loss is a descriptive engine-comparison measure, not a skill rating. Each position belongs to at most one primary evidence family under the listed priority.</p></div><button className="text-button" type="button" onClick={downloadTechnicalJson}>Download raw report JSON</button></div>
          <div className="summary-strip"><div><strong>{result.games_analyzed}</strong><span>RAPID GAMES</span></div><div><strong>{result.player_moves}</strong><span>PLAYER POSITIONS ANALYZED</span></div><div><strong>{result.rating_context.median_rating ?? '?'}</strong><span>MEDIAN CHESS.COM RAPID</span></div></div>
          <div className="attribute-list" role="group" aria-label="Technical attribute evidence">
            {ATTRS.map(([key, short]) => { const attribute = technicalReport?.attributes[key]; if (!attribute) return null; const active = selectedAttribute === key; const points = attribute.evidence.mean_loss_percentage_points; return <button key={key} type="button" aria-pressed={active} className={`attribute-tab ${active ? 'active' : ''}`} onClick={() => setSelectedAttribute(key)}><span className="tab-short">{short}</span><span className="tab-name">{attribute.definition.title}</span><span className="tab-count">{attribute.evidence.positions} eligible positions</span><strong>{points == null ? '?' : `${points.toFixed(2)} pp`}</strong><span className="tab-arrow" aria-hidden="true">→</span></button>; })}
          </div>
          {currentAttribute && <section className="attribute-detail" aria-label={`${currentAttribute.definition.title} evidence`} aria-live="polite">
            <div className="detail-top"><span className="detail-label">{currentAttribute.definition.title.toUpperCase()} ? DESCRIPTIVE EVIDENCE</span><span className="evidence-badge">{currentAttribute.evidence.evidence_status}</span></div>
            <p className="detail-definition">{currentAttribute.definition.definition}</p><div className="limitation"><span>ELIGIBILITY RULE</span><p>{currentAttribute.definition.eligibility ?? ELIGIBILITY_FALLBACK[selectedAttribute] ?? 'Eligibility metadata was not recorded for this saved analysis.'}</p></div>
            <div className="detail-metric"><strong>{currentAttribute.evidence.mean_loss_percentage_points == null ? 'No eligible positions' : `${currentAttribute.evidence.mean_loss_percentage_points.toFixed(2)} percentage points`}</strong><span>mean expected-score loss against the engine’s selected best move; not an ability score</span></div>
            <div className="detail-stats"><div><b>{currentAttribute.evidence.positions}</b><span>eligible positions</span></div><div><b>{currentAttribute.evidence.eligible_games ?? currentAttribute.evidence.independent_games ?? 0}</b><span>games with eligible positions</span></div><div><b>{currentAttribute.evidence.opponents}</b><span>represented opponents</span></div></div>
            {currentAttribute.evidence.game_outcomes && <div className="outcome-strip"><span>RESULTS IN ELIGIBLE GAMES</span><div><b>{currentAttribute.evidence.game_outcomes.wins} W</b><b>{currentAttribute.evidence.game_outcomes.draws} D</b><b>{currentAttribute.evidence.game_outcomes.losses} L</b></div></div>}
            {Object.keys(currentAttribute.evidence.context_metrics ?? {}).length > 0 && <div className="context-metrics"><span className="detail-label">CONTEXT EVIDENCE ? DESCRIPTIVE</span>{Object.entries(currentAttribute.evidence.context_metrics ?? {}).map(([key, value]) => <div key={key}><span>{METRIC_LABELS[key] ?? key.replaceAll('_', ' ')}</span><b>{value == null ? '?' : Number.isInteger(value) ? value : value.toFixed(3)}</b></div>)}</div>}
            {Object.keys(currentAttribute.evidence.position_difficulty_context ?? {}).length > 0 && <div className="context-metrics"><span className="detail-label">POSITION DIFFICULTY CONTEXT ? NOT WEIGHTED</span>{Object.entries(currentAttribute.evidence.position_difficulty_context ?? {}).map(([key, value]) => <div key={key}><span>{METRIC_LABELS[key] ?? key.replaceAll('_', ' ')}</span><b>{value == null ? '?' : Number.isInteger(value) ? value : value.toFixed(3)}</b></div>)}</div>}
            <p className="interval-note">Rating coverage: {currentAttribute.evidence.rated_games ?? 0} games and {currentAttribute.evidence.rated_opponents ?? 0} rated opponents. Position-difficulty fields are shown for context and are not used to turn engine retention into an ability rating.</p>
            {intervalPp ? <p className="interval-note">Opponent-clustered 95% bootstrap interval: {intervalPp[0].toFixed(2)}–{intervalPp[1].toFixed(2)} expected-score percentage points. Moves are averaged within games first. This interval describes sampling uncertainty, not calibration.</p> : <p className="interval-note">No opponent-clustered sampling interval is available. {currentAttribute.evidence.uncertainty?.limitation ?? 'The eligible sample does not contain enough identifiable independent opponent clusters.'}</p>}
            {currentAttribute.sample.length > 0 && <div className="move-evidence"><span className="detail-label">SAMPLE DECISIONS ? ENGINE SEARCH DATA</span>{currentAttribute.sample.slice(0, 4).map((move, index) => <div className="move-row" key={`${move.game_index}-${move.ply}-${index}`}><span>GAME {move.game_index} ? {move.phase}</span><strong>{move.played_move}</strong><i>engine choice {move.best_move}</i><b>{(move.expected_score_loss * 100).toFixed(1)} pp loss ? {move.loss_cp} cp</b><small>best {move.best_cp ?? '?'} cp / played {move.played_cp ?? '?'} cp; depth {move.best_depth ?? '?'}/{move.played_depth ?? '?'}</small></div>)}</div>}
            <div className="limitation"><span>LIMITATION</span><p>{currentAttribute.definition.limitation}</p></div>
          </section>}
          <div className="report-integrity"><div><span className="detail-label">CLASSIFICATION COVERAGE</span><p>{technicalReport?.classified_positions ?? '?'} positions assigned a primary evidence family; {technicalReport?.unclassified_positions ?? '?'} unclassified. Family counts are exclusive, not six independent samples.</p></div><div><span className="detail-label">SCORING STATUS</span><p>{result.calibration.reason} The technical evidence below is descriptive only.</p></div></div>
          {technicalReport && <section className="phase-overview" aria-label="Decision evidence by game phase"><div><span className="detail-label">DECISIONS BY GAME PHASE</span><p>Mean engine expected-score loss by phase, in percentage points. Descriptive only.</p></div><div className="phase-evidence-list">{Object.entries(technicalReport.phases).map(([phase, value]) => <div key={phase}><span>{phase}</span><b>{value.positions} positions</b><strong>{value.evidence.mean_loss_percentage_points == null ? '?' : `${value.evidence.mean_loss_percentage_points.toFixed(2)} pp`}</strong></div>)}</div></section>}
          {technicalReport && <div className="move-labels"><div><span className="kicker"><span className="kicker-rule" /> ENGINE COMPARISON LABELS</span><p>Centipawn-loss buckets from recorded searches; these are not official human-skill categories.</p></div><div className="label-items">{Object.entries(technicalReport.move_labels).map(([name, value]) => <span key={name}><b>{value}</b>{name.replaceAll('_', ' ').toUpperCase()}</span>)}</div></div>}
        </section>
        {downloadError && <p className="export-error" role="alert">{downloadError}</p>}
      </section>}
      <footer className="site-footer"><span>CHESSCARD · A WORK IN PROGRESS</span><span>Independent project · Not affiliated with Chess.com</span></footer>
    </main>
  );
}
