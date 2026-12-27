/**
 * Pixel Agent — Interactive Habbo-style Pixel Art Telemetry Dashboard
 *
 * Zero-dependency Node.js server (uses built-in `node:http`, `node:fs`, `node:sqlite`).
 * Auto-detects local AI coding agent telemetry on the user's machine:
 *   - OpenCode    (~/.local/share/opencode/opencode.db)
 *   - Antigravity (~/.gemini/antigravity/brain)
 *   - Codex       (~/.codex/state_5.sqlite + ~/.codex/logs_2.sqlite)
 *   - Claude Code (~/.claude/projects/*.jsonl)
 *
 * Pass `--demo` (or set `DEMO_MODE=1`) to run with sanitized sample data.
 * Override paths via env vars: PORT, HOST, OPENCODE_DB, ANTIGRAVITY_BRAIN_DIR,
 * CODEX_DIR, CLAUDE_DIR, SWARM_COORD_ID, GITHUB_REPO_URL.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');

const DEMO_MODE = process.argv.includes('--demo') || process.env.DEMO_MODE === '1';
const DEMO_LIVE_PATH = path.join(__dirname, 'demo', 'live.demo.json');
const DEMO_BOARD_PATH = path.join(__dirname, 'demo', 'board.demo.jsonl');

function loadDemoLive() {
  try {
    return JSON.parse(fs.readFileSync(DEMO_LIVE_PATH, 'utf8'));
  } catch {
    return { demo: true, rosterCount: 0, workers: [], opencode: { available: false, overview: {}, costTokens: {} }, antigravity: {}, codex: {}, claude: {} };
  }
}

function loadDemoBoard(allMode = false) {
  const messages = [];
  try {
    if (!fs.existsSync(DEMO_BOARD_PATH)) return messages;
    const lines = fs.readFileSync(DEMO_BOARD_PATH, 'utf8').trim().split(/\r?\n/).filter(Boolean);
    const slice = allMode ? lines : lines.slice(-45);
    for (const line of slice) {
      try {
        const msg = JSON.parse(line);
        const txt = String(msg.text || '');
        const mentions = (txt.match(/@([\w-]+)/g) || []).map((m) => m.slice(1));
        messages.push({ seq: msg.seq, agent: msg.agent || 'system', text: txt, time: msg.time || '', mentions, isDone: /\[done\]/i.test(txt) });
      } catch {}
    }
  } catch {}
  return messages;
}

const PORT = Number(process.env.PORT) || 4322;
const HOST = process.env.HOST || '127.0.0.1';
const HOME = process.env.USERPROFILE || process.env.HOME || os.homedir() || '';

const OPENCODE_DB = process.env.OPENCODE_DB || path.join(HOME, '.local', 'share', 'opencode', 'opencode.db');
const BRAIN_DIR = process.env.ANTIGRAVITY_BRAIN_DIR || path.join(HOME, '.gemini', 'antigravity', 'brain');
const CODEX_DIR = process.env.CODEX_DIR || path.join(HOME, '.codex');
const CLAUDE_DIR = process.env.CLAUDE_DIR || path.join(HOME, '.claude');
const SWARM_COORD_ID = process.env.SWARM_COORD_ID || '';

// Auto-discover the most recently modified swarm board.jsonl if SWARM_COORD_ID is not set.
function findLatestSwarmBoard() {
  if (SWARM_COORD_ID) {
    const pinned = path.join(BRAIN_DIR, SWARM_COORD_ID, '.system_generated', 'swarm', 'board.jsonl');
    if (fs.existsSync(pinned)) return pinned;
  }
  let bestPath = '';
  let bestMtime = 0;
  try {
    if (!fs.existsSync(BRAIN_DIR)) return '';
    for (const entry of fs.readdirSync(BRAIN_DIR, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(BRAIN_DIR, entry.name, '.system_generated', 'swarm', 'board.jsonl');
      if (fs.existsSync(candidate)) {
        const mt = fs.statSync(candidate).mtimeMs;
        if (mt > bestMtime) { bestMtime = mt; bestPath = candidate; }
      }
    }
  } catch {}
  return bestPath;
}

const GITHUB_REPO_URL = process.env.GITHUB_REPO_URL || 'https://github.com/ly0tr1x/pixel-agent';
const HEARTBEAT_INTERVAL_SEC = 180;
const PROMPT_CACHE_TTL_SEC = 300;
const ACTIVE_SESSION_WINDOW_MS = 10 * 60 * 1000;
const RECENT_SESSION_WINDOW_MS = 60 * 60 * 1000;

let lastHeartbeatAt = Date.now();
let heartbeatCount = 1;
let meetingMode = 'auto'; // 'auto' | 'meeting' | 'working'
let meetingUpdatedAt = Date.now();
let meetingTopic = 'Swarm architecture sync & agent delegation';
let meetingAttendees = null;

// Color palette cycled automatically for dynamically discovered Swarm agents
const ROBOT_PALETTE = [
  '#3b82f6', '#ec4899', '#8b5cf6', '#10b981', '#ef4444',
  '#06b6d4', '#6366f1', '#14b8a6', '#f97316', '#eab308', '#fb7185',
];
const ROBOT_SKINS = [
  'backend-api', 'frontend-ui', 'core-wiring', 'db-rls', 'auth-security',
  'infra-domains', 'devops-release', 'qa-verifier', 'ops-billing', 'landing-mkt', 'crm-marketing',
];

// Dynamically discover Swarm agents from the latest board.jsonl (up to 16).
// Falls back to a clean default 6-agent roster if no Swarm board is found yet.
let rosterCache = { at: 0, data: null };
function discoverSwarmRoster() {
  const now = Date.now();
  if (rosterCache.data && now - rosterCache.at < 30_000) return rosterCache.data;
  const boardPath = findLatestSwarmBoard();
  const seen = new Set(['coordinator']);
  const ordered = ['coordinator'];
  if (boardPath && fs.existsSync(boardPath)) {
    try {
      const lines = fs.readFileSync(boardPath, 'utf8').split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        try {
          const msg = JSON.parse(line);
          const id = String(msg.agent || '').trim();
          if (id && id !== 'system' && !seen.has(id) && ordered.length < 16) {
            seen.add(id);
            ordered.push(id);
          }
        } catch {}
      }
    } catch {}
  }
  if (ordered.length === 1) {
    ['backend', 'frontend', 'database', 'security', 'qa'].forEach((id) => ordered.push(id));
  }
  const built = ordered.map((id, idx) => {
    const isCoordinator = id === 'coordinator';
    const skin = isCoordinator ? 'coordinator' : ROBOT_SKINS[(idx - 1) % ROBOT_SKINS.length];
    return {
      id,
      handle: `@${id}`,
      name: id,
      role: isCoordinator ? 'Lead Coordinator' : 'Swarm Agent (Robot)',
      department: isCoordinator ? 'Command' : 'Swarm',
      color: isCoordinator ? '#f59e0b' : ROBOT_PALETTE[(idx - 1) % ROBOT_PALETTE.length],
      accent: isCoordinator ? '#fbbf24' : ROBOT_PALETTE[(idx - 1) % ROBOT_PALETTE.length],
      skin,
      matchPatterns: [id],
      isCoordinator,
    };
  });
  rosterCache = { at: now, data: built };
  return built;
}

const ROSTER = discoverSwarmRoster();

let cacheSnapshot = { at: 0, data: null };
let agCache = { at: 0, data: null };
let ocCache = { at: 0, data: null };
const spriteMemCache = new Map();
const htmlMemCache = new Map();
let graphCache = { at: 0, data: null };
let claudeCache = { at: 0, data: null };
let codexCache = { at: 0, data: null };

// Read real Claude Code usage logs from ~/.claude/projects/**/*.jsonl (cached 30s).
function readClaudeCodeData() {
  const now = Date.now();
  if (claudeCache.data && now - claudeCache.at < 30000) return claudeCache.data;
  const out = {
    available: false,
    sessions: 0,
    messages: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    totalTokens: 0,
    lastActivityAt: 0,
  };
  const projectsDir = path.join(CLAUDE_DIR, 'projects');
  if (!fs.existsSync(projectsDir)) {
    claudeCache = { at: now, data: out };
    return out;
  }
  out.available = true;
  const walk = (dir, depth = 0) => {
    if (depth > 3) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full, depth + 1);
      else if (ent.isFile() && ent.name.endsWith('.jsonl')) {
        out.sessions += 1;
        try {
          const st = fs.statSync(full);
          if (st.mtimeMs > out.lastActivityAt) out.lastActivityAt = st.mtimeMs;
          if (st.size > 8 * 1024 * 1024) continue; // skip huge files for responsiveness
          const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
          for (const line of lines) {
            if (!line || !line.includes('"usage"')) continue;
            try {
              const obj = JSON.parse(line);
              const u = obj?.message?.usage || obj?.usage;
              if (!u) continue;
              out.messages += 1;
              out.inputTokens += Number(u.input_tokens) || 0;
              out.outputTokens += Number(u.output_tokens) || 0;
              out.cacheReadTokens += Number(u.cache_read_input_tokens) || 0;
              out.cacheWriteTokens += Number(u.cache_creation_input_tokens) || 0;
            } catch {}
          }
        } catch {}
      }
    }
  };
  walk(projectsDir);
  out.totalTokens = out.inputTokens + out.outputTokens + out.cacheReadTokens + out.cacheWriteTokens;
  claudeCache = { at: now, data: out };
  return out;
}

// Read real Codex CLI/Desktop telemetry from ~/.codex/state_5.sqlite & logs_2.sqlite (cached 30s).
function readCodexData() {
  const now = Date.now();
  if (codexCache.data && now - codexCache.at < 30000) return codexCache.data;
  const out = {
    available: false,
    threads: 0,
    tokensUsed: 0,
    logsCount: 0,
    lastActivityAt: 0,
    latestThreads: [],
  };
  const statePath = path.join(CODEX_DIR, 'state_5.sqlite');
  const logsPath = path.join(CODEX_DIR, 'logs_2.sqlite');
  if (!fs.existsSync(statePath) && !fs.existsSync(logsPath)) {
    codexCache = { at: now, data: out };
    return out;
  }
  out.available = true;
  if (fs.existsSync(statePath)) {
    let db;
    try {
      db = new DatabaseSync(statePath, { readOnly: true });
      const row = db.prepare('SELECT COUNT(*) AS c, COALESCE(SUM(tokens_used), 0) AS tok, MAX(updated_at_ms) AS last_ms FROM threads').get();
      out.threads = Number(row?.c) || 0;
      out.tokensUsed = Number(row?.tok) || 0;
      if (row?.last_ms) out.lastActivityAt = Math.max(out.lastActivityAt, Number(row.last_ms));
      out.latestThreads = db.prepare('SELECT title, model, tokens_used, updated_at_ms FROM threads ORDER BY updated_at_ms DESC LIMIT 5').all();
    } catch {} finally { try { db?.close(); } catch {} }
  }
  if (fs.existsSync(logsPath)) {
    let db;
    try {
      db = new DatabaseSync(logsPath, { readOnly: true });
      const row = db.prepare('SELECT COUNT(*) AS c, MAX(ts) AS last_ts FROM logs').get();
      out.logsCount = Number(row?.c) || 0;
      if (row?.last_ts) {
        const ms = Number(row.last_ts) > 1e12 ? Number(row.last_ts) : Number(row.last_ts) * 1000;
        out.lastActivityAt = Math.max(out.lastActivityAt, ms);
      }
    } catch {} finally { try { db?.close(); } catch {} }
  }
  codexCache = { at: now, data: out };
  return out;
}

function findRepoRoot() {
  for (const dir of REPO_CANDIDATES) {
    if (fs.existsSync(path.join(dir, 'PROJECT_GRAPH.md'))) return dir;
  }
  return REPO_CANDIDATES[0];
}

function matchWorkerForSession(directory, title) {
  const hay = `${directory || ''} ${title || ''}`.toLowerCase();
  for (const w of ROSTER) {
    if (w.isCoordinator) continue;
    if (w.matchPatterns.some((p) => hay.includes(p.toLowerCase()))) {
      return w.id;
    }
  }
  if (hay.includes('api') || hay.includes('server')) return 'backend-api';
  return 'coordinator';
}

function readOpenCodeData() {
  const nowCheck = Date.now();
  if (ocCache.data && nowCheck - ocCache.at < 15_000) return ocCache.data;
  const empty = {
    available: false,
    overview: { sessions: 0, messages: 0, days: 0, activeSessions: 0, recentSessions: 0 },
    costTokens: {
      totalCost: 0,
      avgCostPerDay: 0,
      avgTokensPerSession: 0,
      inputTokens: 0,
      outputTokens: 0,
      reasoningTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      totalTokensProcessed: 0,
      cacheHitRatio: 0,
      estimatedFrontierCostUsd: 0,
      estimatedSavingsUsd: 0,
      estimatedSavingsPct: 0,
    },
    tools: [],
    sessions: [],
    byWorker: {},
    lastActivityAt: 0,
  };

  if (!fs.existsSync(OPENCODE_DB)) return empty;

  let db;
  try {
    db = new DatabaseSync(OPENCODE_DB, { readOnly: true });
    const now = Date.now();

    const totals = db.prepare(`
      SELECT
        COUNT(*) AS sessions,
        COALESCE(SUM(cost), 0) AS total_cost,
        COALESCE(SUM(tokens_input), 0) AS input_tokens,
        COALESCE(SUM(tokens_output), 0) AS output_tokens,
        COALESCE(SUM(tokens_reasoning), 0) AS reasoning_tokens,
        COALESCE(SUM(tokens_cache_read), 0) AS cache_read,
        COALESCE(SUM(tokens_cache_write), 0) AS cache_write,
        MIN(time_created) AS min_time,
        MAX(time_updated) AS max_time
      FROM session
    `).get();

    const msgCountRow = db.prepare(`SELECT COUNT(*) AS cnt FROM message`).get();
    const sessionRows = db.prepare(`
      SELECT id, title, directory, cost, tokens_input, tokens_output, tokens_reasoning,
             tokens_cache_read, tokens_cache_write, agent, model, time_created, time_updated
      FROM session
      ORDER BY time_updated DESC
      LIMIT 120
    `).all();

    const partTools = db.prepare(`
      SELECT
        json_extract(data, '$.tool') AS tool_name,
        COUNT(*) AS cnt
      FROM part
      WHERE json_extract(data, '$.type') = 'tool'
        AND json_extract(data, '$.tool') IS NOT NULL
      GROUP BY tool_name
      ORDER BY cnt DESC
      LIMIT 20
    `).all();

    const totalToolCalls = partTools.reduce((acc, r) => acc + Number(r.cnt || 0), 0) || 1;
    const tools = partTools.map((r) => ({
      name: String(r.tool_name),
      count: Number(r.cnt || 0),
      percent: Math.round((Number(r.cnt || 0) / totalToolCalls) * 1000) / 10,
    }));

    const inputTokens = Number(totals.input_tokens || 0);
    const outputTokens = Number(totals.output_tokens || 0);
    const reasoningTokens = Number(totals.reasoning_tokens || 0);
    const cacheReadTokens = Number(totals.cache_read || 0);
    const cacheWriteTokens = Number(totals.cache_write || 0);
    const totalCost = Number(totals.total_cost || 0);
    const totalSessions = Number(totals.sessions || 0);
    const totalMessages = Number(msgCountRow.cnt || 0);

    const spanMs = Math.max(86_400_000, Number(totals.max_time || now) - Number(totals.min_time || now));
    const days = Math.max(1, Math.round((spanMs / 86_400_000) * 10) / 10);

    const pool = inputTokens + cacheReadTokens;
    const cacheHitRatio = pool > 0 ? (cacheReadTokens / pool) * 100 : 0;
    const totalTokensProcessed = inputTokens + outputTokens + reasoningTokens + cacheReadTokens + cacheWriteTokens;

    // Reference frontier tier pricing ($3/M input, $0.30/M cache read, $15/M output+reasoning)
    // Clearly surfaced as an estimate in the UI.
    const estimatedFrontierCostUsd =
      (inputTokens / 1e6) * 3.0 +
      (cacheReadTokens / 1e6) * 0.3 +
      ((outputTokens + reasoningTokens) / 1e6) * 15.0 +
      (cacheWriteTokens / 1e6) * 3.75;
    const estimatedSavingsUsd = Math.max(0, estimatedFrontierCostUsd - totalCost);
    const estimatedSavingsPct = estimatedFrontierCostUsd > 0
      ? (estimatedSavingsUsd / estimatedFrontierCostUsd) * 100
      : 0;

    const byWorker = {};
    for (const w of ROSTER) {
      byWorker[w.id] = {
        sessions: 0,
        activeSessions: 0,
        recentSessions: 0,
        cost: 0,
        inputTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
        cacheReadTokens: 0,
        totalTokens: 0,
        cacheHitRatio: 0,
        lastSessionAt: 0,
        lastSessionTitle: '',
        latestSessions: [],
      };
    }

    let activeSessions = 0;
    let recentSessions = 0;

    const mappedSessions = sessionRows.map((s) => {
      const workerId = matchWorkerForSession(s.directory, s.title);
      const updatedMs = Number(s.time_updated || 0);
      const ageMs = now - updatedMs;
      const isActive = ageMs <= ACTIVE_SESSION_WINDOW_MS;
      const isRecent = ageMs <= RECENT_SESSION_WINDOW_MS;
      if (isActive) activeSessions += 1;
      if (isRecent) recentSessions += 1;

      const sIn = Number(s.tokens_input || 0);
      const sOut = Number(s.tokens_output || 0);
      const sReas = Number(s.tokens_reasoning || 0);
      const sCR = Number(s.tokens_cache_read || 0);
      const sCW = Number(s.tokens_cache_write || 0);
      const sCost = Number(s.cost || 0);
      const sTotal = sIn + sOut + sReas + sCR + sCW;
      const sPool = sIn + sCR;
      const sHit = sPool > 0 ? (sCR / sPool) * 100 : 0;

      const bucket = byWorker[workerId] || byWorker['backend-api'];
      bucket.sessions += 1;
      if (isActive) bucket.activeSessions += 1;
      if (isRecent) bucket.recentSessions += 1;
      bucket.cost += sCost;
      bucket.inputTokens += sIn;
      bucket.outputTokens += sOut;
      bucket.reasoningTokens += sReas;
      bucket.cacheReadTokens += sCR;
      bucket.totalTokens += sTotal;
      if (updatedMs > bucket.lastSessionAt) {
        bucket.lastSessionAt = updatedMs;
        bucket.lastSessionTitle = s.title || s.id;
      }
      if (bucket.latestSessions.length < 4) {
        bucket.latestSessions.push({
          id: s.id,
          title: s.title || 'Sesión OpenCode',
          model: s.model || 'deepseek-v4.1-flash',
          tokens: sTotal,
          cost: sCost,
          cacheHitRatio: Math.round(sHit * 10) / 10,
          updatedAt: updatedMs,
          active: isActive,
          recent: isRecent,
        });
      }

      return {
        id: s.id,
        workerId,
        title: s.title || 'Sesión OpenCode',
        directory: s.directory || '',
        tokens: sTotal,
        cost: sCost,
        cacheHitRatio: Math.round(sHit * 10) / 10,
        updatedAt: updatedMs,
        active: isActive,
        recent: isRecent,
      };
    });

    for (const k of Object.keys(byWorker)) {
      const b = byWorker[k];
      const bPool = b.inputTokens + b.cacheReadTokens;
      b.cacheHitRatio = bPool > 0 ? Math.round((b.cacheReadTokens / bPool) * 1000) / 10 : 0;
      b.cost = Math.round(b.cost * 10000) / 10000;
    }

    const ocResult = {
      available: true,
      overview: {
        sessions: totalSessions,
        messages: totalMessages,
        days,
        activeSessions,
        recentSessions,
      },
      costTokens: {
        totalCost: Math.round(totalCost * 10000) / 10000,
        avgCostPerDay: Math.round((totalCost / days) * 10000) / 10000,
        avgTokensPerSession: totalSessions > 0 ? Math.round(totalTokensProcessed / totalSessions) : 0,
        inputTokens,
        outputTokens,
        reasoningTokens,
        cacheReadTokens,
        cacheWriteTokens,
        totalTokensProcessed,
        cacheHitRatio: Math.round(cacheHitRatio * 10) / 10,
        estimatedFrontierCostUsd: Math.round(estimatedFrontierCostUsd * 100) / 100,
        estimatedSavingsUsd: Math.round(estimatedSavingsUsd * 100) / 100,
        estimatedSavingsPct: Math.round(estimatedSavingsPct * 10) / 10,
      },
      tools,
      sessions: mappedSessions.slice(0, 14),
      byWorker,
      lastActivityAt: Number(totals.max_time || 0),
    };
    ocCache = { at: Date.now(), data: ocResult };
    return ocResult;
  } catch (err) {
    return { ...empty, error: err.message };
  } finally {
    if (db) {
      try { db.close(); } catch {}
    }
  }
}

function scanAntigravityLogs() {
  const now = Date.now();
  if (agCache.data && now - agCache.at < 60_000) return agCache.data;

  const result = {
    conversations: 0,
    transcriptCount: 0,
    totalEvents: 0,
    totalBytes: 0,
    toolCalls: 0,
    heartbeatCalls: 0,
    swarmLastActiveAt: 0,
    swarmRecentMentions: [],
    swarmRecentCount: 0,
    recent: [],
  };

  if (!BRAIN_DIR || !fs.existsSync(BRAIN_DIR)) return result;

  try {
    const entries = fs.readdirSync(BRAIN_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      result.conversations += 1;
      const logPath = path.join(BRAIN_DIR, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
      if (!fs.existsSync(logPath)) continue;
      try {
        const stat = fs.statSync(logPath);
        result.transcriptCount += 1;
        result.totalBytes += stat.size;

        // Read tail for huge transcripts to keep scans instant
        const maxRead = 1_500_000;
        let content = '';
        if (stat.size > maxRead) {
          const fd = fs.openSync(logPath, 'r');
          const buf = Buffer.alloc(maxRead);
          fs.readSync(fd, buf, 0, maxRead, stat.size - maxRead);
          fs.closeSync(fd);
          content = buf.toString('utf8');
          const estLines = Math.round((stat.size / maxRead) * content.split(/\r?\n/).length);
          result.totalEvents += estLines;
        } else {
          content = fs.readFileSync(logPath, 'utf8');
          result.totalEvents += content.split(/\r?\n/).filter(Boolean).length;
        }

        const toolMatches = content.match(/"name"\s*:\s*"(run_command|read_file|write_file|edit_file|schedule|invoke_subagent|swarm|search_web)"/g);
        const hbMatches = content.match(/"NotificationTimeoutSeconds"\s*:\s*180|"DurationSeconds"\s*:\s*180/g);
        result.toolCalls += toolMatches ? toolMatches.length : 0;
        result.heartbeatCalls += hbMatches ? hbMatches.length : 0;

        if (entry.name === SWARM_COORD_ID) {
          result.swarmLastActiveAt = stat.mtimeMs;
          const tail = content.slice(-24_000);
          const mentionSet = new Set();
          for (const w of ROSTER) {
            if (tail.toLowerCase().includes(w.handle.toLowerCase())) mentionSet.add(w.id);
          }
          result.swarmRecentMentions = [...mentionSet];
          result.swarmRecentCount = result.swarmRecentMentions.length;
        }

        result.recent.push({
          id: entry.name.slice(0, 8),
          sizeKb: Math.round((stat.size / 1024) * 10) / 10,
          toolCalls: toolMatches ? toolMatches.length : 0,
          updatedAt: stat.mtime.toISOString(),
        });
      } catch {}
    }
    result.recent.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    result.recent = result.recent.slice(0, 6);
  } catch {}

  agCache = { at: now, data: result };
  return result;
}

function readProjectGraph() {
  const now = Date.now();
  if (graphCache.data && now - graphCache.at < 30_000) return graphCache.data;

  const repoRoot = findRepoRoot();
  const mdPath = path.join(repoRoot, 'PROJECT_GRAPH.md');
  const graphJsonPath = path.join(repoRoot, 'graphify-out', 'graph.json');
  const graphReportPath = path.join(repoRoot, 'graphify-out', 'GRAPH_REPORT.md');

  const data = {
    repoRoot,
    generatedAt: null,
    summary: {
      modules: 0,
      endpoints: 0,
      prismaModels: 0,
      rlsTables: 0,
      forceRlsTables: 0,
      criticalZones: 5,
      tests: 0,
    },
    graphify: {
      nodes: 4909,
      edges: 15227,
      communities: 190,
      fileSizeMb: 0,
      available: false,
    },
    modules: [],
    rlsGaps: [],
    securityPillars: [
      { id: 'rls', label: 'FORCE RLS', detail: 'Aislamiento por tenant obligatorio en PostgreSQL' },
      { id: 'auth', label: 'Session Auth', detail: 'HttpOnly cookie sessions + origin checks' },
      { id: 'crypto', label: 'AES-256-GCM', detail: 'Cifrado de credenciales y secretos' },
      { id: 'audit', label: 'Hash Chain SHA-256', detail: 'Auditoría append-only a prueba de alteraciones' },
      { id: 'zones', label: '5 Zonas Críticas', detail: 'auth · rls · kardex · ledger · debts' },
    ],
    brandPillars: [
      { id: 'mark', label: 'Pixel Agent', detail: 'Open-source AI agent office dashboard' },
      { id: 'themes', label: '3 Estilos Tienda', detail: 'Restaurante · Bodegón · Tienda General' },
      { id: 'menus', label: '10 Plantillas Menú', detail: 'Exportación PDF y PNG en PhysicalMenuEditor' },
      { id: 'ui', label: 'Sistema Visual', detail: 'Tailwind v4 · Lucide · Dark/Glass' },
    ],
  };

  if (fs.existsSync(mdPath)) {
    try {
      const md = fs.readFileSync(mdPath, 'utf8');
      const genMatch = md.match(/Generado autom[aá]ticamente:\s*(\S+)/i);
      if (genMatch) data.generatedAt = genMatch[1];

      const num = (re) => {
        const m = md.match(re);
        return m ? Number(m[1]) : 0;
      };
      data.summary.modules = num(/M[oó]dulos backend\s*\|\s*(\d+)/i);
      data.summary.endpoints = num(/Endpoints HTTP\s*\|\s*(\d+)/i);
      data.summary.prismaModels = num(/Modelos Prisma\s*\|\s*(\d+)/i);
      const rlsM = md.match(/Tablas con RLS\s*\|\s*(\d+)\s*\((\d+)\s*FORCE/i);
      if (rlsM) {
        data.summary.rlsTables = Number(rlsM[1]);
        data.summary.forceRlsTables = Number(rlsM[2]);
      }
      data.summary.tests = num(/Archivos de test\s*\|\s*(\d+)/i);

      const modLines = md.match(/^\| `[a-zA-Z0-9_-]+` \|.*$/gm) || [];
      for (const line of modLines) {
        const cols = line.split('|').map((c) => c.trim()).filter(Boolean);
        if (cols.length >= 8 && !cols[0].includes(' ')) {
          const id = cols[0].replace(/`/g, '');
          if (cols[4].includes('tablas') || cols[4] === '—') {
            data.modules.push({
              id,
              services: Number(cols[1]) || 0,
              endpoints: Number(cols[2]) || 0,
              tables: cols[4],
              critical: cols[5] === '—' ? [] : cols[5].split(',').map((z) => z.replace(/`/g, '').trim()),
              persistence: cols[6].replace(/`/g, ''),
              tests: Number(cols[7]) || 0,
            });
          } else if (cols[3] && cols[3].includes('GLOBAL/SIN RLS')) {
            data.rlsGaps.push(id);
          }
        }
      }
    } catch {}
  }

  if (fs.existsSync(graphJsonPath)) {
    try {
      const stat = fs.statSync(graphJsonPath);
      data.graphify.available = true;
      data.graphify.fileSizeMb = Math.round((stat.size / (1024 * 1024)) * 10) / 10;
    } catch {}
  }
  if (fs.existsSync(graphReportPath)) {
    try {
      const rep = fs.readFileSync(graphReportPath, 'utf8').slice(0, 3000);
      const nM = rep.match(/(\d[\d,]*)\s*nodes/i);
      const eM = rep.match(/(\d[\d,]*)\s*edges/i);
      const cM = rep.match(/(\d[\d,]*)\s*communit/i);
      if (nM) data.graphify.nodes = Number(nM[1].replace(/,/g, ''));
      if (eM) data.graphify.edges = Number(eM[1].replace(/,/g, ''));
      if (cM) data.graphify.communities = Number(cM[1].replace(/,/g, ''));
    } catch {}
  }

  graphCache = { at: now, data };
  return data;
}

function buildLiveSnapshot(force = false, useDemo = DEMO_MODE) {
  if (useDemo) return { ...loadDemoLive(), ts: Date.now(), repoUrl: GITHUB_REPO_URL };
  const now = Date.now();
  if (!force && cacheSnapshot.data && now - cacheSnapshot.at < 10_000) {
    return cacheSnapshot.data;
  }

  const opencode = readOpenCodeData();
  const antigravity = scanAntigravityLogs();
  const claude = readClaudeCodeData();
  const codex = readCodexData();
  const activeRoster = discoverSwarmRoster();

  const workers = activeRoster.map((w) => {
    const oc = opencode.byWorker[w.id] || {
      sessions: 0,
      activeSessions: 0,
      recentSessions: 0,
      cost: 0,
      totalTokens: 0,
      cacheHitRatio: 0,
      lastSessionAt: 0,
      lastSessionTitle: '',
      latestSessions: [],
    };
    const isMentioned = antigravity.swarmRecentMentions.includes(w.id);

    let status = 'idle';
    if (meetingMode === 'meeting') {
      const invited = !meetingAttendees || meetingAttendees.length === 0 || w.isCoordinator || meetingAttendees.includes(w.id);
      if (invited) status = 'meeting';
      else if (oc.activeSessions > 0) status = 'delegating';
      else if (oc.recentSessions > 0 || isMentioned) status = 'working';
      else status = 'standby';
    } else if (meetingMode === 'working') {
      status = oc.activeSessions > 0 || oc.recentSessions > 0 ? 'delegating' : 'working';
    } else {
      if (oc.activeSessions > 0) status = 'delegating';
      else if (oc.recentSessions > 0 || isMentioned) status = 'working';
      else if (w.isCoordinator && now - antigravity.swarmLastActiveAt < 10 * 60 * 1000) status = 'coordinating';
      else status = 'standby';
    }

    const hasAssistant =
      status === 'delegating' ||
      oc.recentSessions > 0 ||
      (meetingMode === 'working' && oc.sessions > 0);

    return {
      ...w,
      status,
      hasAssistant,
      isMentioned,
      opencode: oc,
    };
  });

  // Build a short, real task summary from latest OpenCode sessions + coordinator
  const recentTitles = opencode.sessions
    .slice(0, 4)
    .map((s) => String(s.title || '').replace(/^Ejecutar (instrucciones de |prompt )/i, '').slice(0, 46))
    .filter(Boolean);
  const attendeeNames = workers.filter((w) => w.status === 'meeting').map((w) => w.id);

  const elapsedSec = Math.floor((now - lastHeartbeatAt) / 1000);
  const snapshot = {
    ts: now,
    rosterCount: activeRoster.length,
    repoUrl: GITHUB_REPO_URL,
    meeting: {
      mode: meetingMode,
      topic: meetingTopic,
      updatedAt: meetingUpdatedAt,
      attendees: meetingAttendees,
      attendeeNames,
      recentTasks: recentTitles,
    },
    heartbeat: {
      lastHeartbeatAt,
      heartbeatCount,
      elapsedSec,
      heartbeatIntervalSec: HEARTBEAT_INTERVAL_SEC,
      promptCacheTtlSec: PROMPT_CACHE_TTL_SEC,
      cacheState:
        elapsedSec >= PROMPT_CACHE_TTL_SEC
          ? 'COLD'
          : elapsedSec >= HEARTBEAT_INTERVAL_SEC
            ? 'HEARTBEAT_DUE'
            : 'WARM',
    },
    opencode,
    antigravity,
    claude,
    codex,
    workers,
  };

  cacheSnapshot = { at: now, data: snapshot };
  return snapshot;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

const sseClients = new Set();

function broadcastSnapshot() {
  if (sseClients.size === 0) return;
  const payload = `data: ${JSON.stringify(buildLiveSnapshot(false))}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

setInterval(broadcastSnapshot, 10_000);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);

  if (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/habbo' || url.pathname === '/habbo.html') {
    const file = fs.existsSync(path.join(__dirname, 'habbo.html')) ? path.join(__dirname, 'habbo.html') : path.join(__dirname, 'index.html');
    fs.readFile(file, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500);
        return res.end('habbo.html not found');
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
    });
    return;
  }

  if (url.pathname.startsWith('/vendor/') || url.pathname.startsWith('/models/') || url.pathname.startsWith('/sprites/') || url.pathname.startsWith('/timelapse/')) {
    const folder = url.pathname.startsWith('/models/') ? 'models'
      : url.pathname.startsWith('/sprites/') ? 'sprites'
      : url.pathname.startsWith('/timelapse/') ? 'timelapse'
      : 'vendor';
    const safeName = path.basename(url.pathname);
    const filePath = path.join(__dirname, folder, safeName);
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const extraMime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
    let buf = spriteMemCache.get(filePath);
    if (!buf) {
      buf = fs.readFileSync(filePath);
      spriteMemCache.set(filePath, buf);
    }
    res.writeHead(200, {
      'Content-Type': MIME[ext] || extraMime[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=86400',
      'Content-Length': buf.length,
    });
    res.end(buf);
    return;
  }

  if (url.pathname === '/api/live' && req.method === 'GET') {
    const useDemo = DEMO_MODE || url.searchParams.get('demo') === '1';
    return sendJson(res, 200, buildLiveSnapshot(url.searchParams.get('force') === '1', useDemo));
  }

  if (url.pathname === '/api/timelapse' && req.method === 'GET') {
    const useDemo = DEMO_MODE || url.searchParams.get('demo') === '1';
    const demoTlPath = path.join(__dirname, 'demo', 'timelapse.demo.json');
    if (useDemo) {
      try { return sendJson(res, 200, { ok: true, ...JSON.parse(fs.readFileSync(demoTlPath, 'utf8')) }); }
      catch { return sendJson(res, 200, { ok: true, demo: true, frames: [] }); }
    }
    const tlDir = path.join(__dirname, 'timelapse');
    const frames = [];
    if (fs.existsSync(tlDir)) {
      try {
        for (const name of fs.readdirSync(tlDir).sort()) {
          if (!/\.(png|jpe?g|webp)$/i.test(name)) continue;
          const m = name.match(/^(\d+)/);
          const seq = m ? Number(m[1]) : frames.length + 1;
          const label = name.replace(/^\d+[_-]?/, '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || `Frame ${seq}`;
          frames.push({ seq, label, image: `./timelapse/${name}` });
        }
      } catch {}
    }
    return sendJson(res, 200, { ok: true, demo: false, count: frames.length, frames });
  }

  if (url.pathname === '/api/roster' && req.method === 'GET') {
    const useDemo = DEMO_MODE || url.searchParams.get('demo') === '1';
    if (useDemo) {
      const demo = loadDemoLive();
      return sendJson(res, 200, { ok: true, demo: true, count: (demo.workers || []).length, roster: demo.workers || [] });
    }
    const roster = discoverSwarmRoster();
    return sendJson(res, 200, { ok: true, count: roster.length, roster });
  }

  if (url.pathname === '/api/swarm-board' && req.method === 'GET') {
    const useDemo = DEMO_MODE || url.searchParams.get('demo') === '1';
    const allMode = url.searchParams.get('all') === '1';
    if (useDemo) {
      const messages = loadDemoBoard(allMode);
      return sendJson(res, 200, { ok: true, demo: true, count: messages.length, all: allMode, messages });
    }
    const boardPath = findLatestSwarmBoard();
    const messages = [];
    const rosterIds = discoverSwarmRoster().map((r) => r.id);
    try {
      if (fs.existsSync(boardPath)) {
        const lines = fs.readFileSync(boardPath, 'utf8').trim().split(/\r?\n/).filter(Boolean);
        const slice = allMode ? lines : lines.slice(-45);
        for (const line of slice) {
          try {
            const msg = JSON.parse(line);
            const txt = String(msg.text || '');
            const mentions = rosterIds.filter((id) => txt.includes(`@${id}`));
            messages.push({
              seq: msg.seq,
              agent: msg.agent || 'system',
              text: txt,
              time: msg.time || '',
              mentions,
              isDone: /\[done\]/i.test(txt),
            });
          } catch {}
        }
      }
    } catch {}
    return sendJson(res, 200, { ok: true, count: messages.length, all: allMode, messages });
  }

  if (url.pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.write(`retry: 3000\ndata: ${JSON.stringify(buildLiveSnapshot(false))}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (url.pathname === '/api/heartbeat' && req.method === 'POST') {
    lastHeartbeatAt = Date.now();
    heartbeatCount += 1;
    broadcastSnapshot();
    return sendJson(res, 200, {
      ok: true,
      lastHeartbeatAt,
      heartbeatCount,
    });
  }

  if (url.pathname === '/api/meeting' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const parsed = body ? JSON.parse(body) : {};
        const nextMode = parsed.mode;
        if (nextMode === 'auto' || nextMode === 'meeting' || nextMode === 'working') {
          meetingMode = nextMode;
          meetingUpdatedAt = Date.now();
          if (Array.isArray(parsed.attendees) && parsed.attendees.length > 0) {
            meetingAttendees = parsed.attendees.filter((id) => typeof id === 'string');
          } else if (nextMode !== 'meeting') {
            meetingAttendees = null;
          } else {
            meetingAttendees = null;
          }
        }
        if (typeof parsed.topic === 'string' && parsed.topic.trim()) {
          meetingTopic = parsed.topic.trim().slice(0, 120);
        }
      } catch {}
      broadcastSnapshot();
      sendJson(res, 200, { ok: true, mode: meetingMode, attendees: meetingAttendees, topic: meetingTopic, updatedAt: meetingUpdatedAt });
    });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  if (DEMO_MODE) {
    console.log(`Pixel Agent (DEMO MODE) running at http://${HOST}:${PORT}`);
    console.log(`Loaded sanitized sample board & telemetry from ./demo/`);
  } else {
    const oc = fs.existsSync(OPENCODE_DB) ? 'ON' : 'OFF';
    const ag = fs.existsSync(BRAIN_DIR) ? 'ON' : 'OFF';
    const cx = fs.existsSync(CODEX_DIR) ? 'ON' : 'OFF';
    const cl = fs.existsSync(path.join(CLAUDE_DIR, 'projects')) ? 'ON' : 'OFF';
    console.log(`Pixel Agent running at http://${HOST}:${PORT}`);
    console.log(`Swarm Roster: ${discoverSwarmRoster().length} agents auto-discovered`);
    console.log(`Providers -> OpenCode: ${oc} | Antigravity: ${ag} | Codex: ${cx} | Claude Code: ${cl}`);
  }
  console.log(`Enjoying Pixel Agent? Leave a star on GitHub: ${GITHUB_REPO_URL}`);
});

