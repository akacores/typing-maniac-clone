// Servidor mínimo de CODEMANIAC: sirve dist/ y guarda el ranking en SQLite.
// Sin dependencias externas: usa node:http y node:sqlite (Node 22.13+).
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 80;
const DATA_DIR = resolve(process.env.DATA_DIR || join(here, '..', 'data'));
const STATIC_DIR = resolve(process.env.STATIC_DIR || join(here, '..', 'dist'));

const MAX_SCORE = 1_000_000;
const MAX_LEVEL = 99;
const MAX_BODY = 2048;
const NAME_RE = /^[\p{L}\p{N} _.-]{2,16}$/u;
const ID_RE = /^[0-9a-f-]{36}$/i;

mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(join(DATA_DIR, 'scores.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS scores (
    player_id  TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    score      INTEGER NOT NULL,
    level      INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_scores_score ON scores (score DESC);
`);

const upsert = db.prepare(`
  INSERT INTO scores (player_id, name, score, level, created_at)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(player_id) DO UPDATE SET
    name = excluded.name,
    level = CASE WHEN excluded.score > score THEN excluded.level ELSE level END,
    created_at = CASE WHEN excluded.score > score THEN excluded.created_at ELSE created_at END,
    score = MAX(score, excluded.score)
`);
const top = db.prepare(`
  SELECT player_id AS user_id, name AS username, score, level, created_at
  FROM scores ORDER BY score DESC, created_at ASC LIMIT ?
`);
const byPlayer = db.prepare('SELECT score, level FROM scores WHERE player_id = ?');
const countAbove = db.prepare('SELECT COUNT(*) AS n FROM scores WHERE score > ?');
const countAll = db.prepare('SELECT COUNT(*) AS n FROM scores');

// Límite de peticiones por IP (en memoria).
const hits = new Map();
function limited(ip, kind, max) {
  const now = Date.now();
  const key = `${kind}:${ip}`;
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > max;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
}, 60_000).unref();

function clientIp(req) {
  // Detrás de Traefik, la última IP de X-Forwarded-For es la que vio el proxy.
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff) return xff.split(',').pop().trim();
  return req.socket.remoteAddress || 'unknown';
}

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isJson ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function rankOf(score) {
  return countAbove.get(score).n + 1;
}

async function handleApi(req, res, url) {
  const ip = clientIp(req);
  if (limited(ip, 'all', 120)) return send(res, 429, { error: 'too_many_requests' });

  if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok: true });

  if (req.method === 'GET' && url.pathname === '/api/leaderboard') {
    const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '20', 10) || 20, 1), 100);
    const rows = top.all(limit).map((r, i) => ({ id: `${i + 1}`, ...r }));
    return send(res, 200, rows);
  }

  if (req.method === 'GET' && url.pathname === '/api/rank') {
    const player = url.searchParams.get('player') || '';
    if (!ID_RE.test(player)) return send(res, 400, { error: 'invalid_player' });
    const mine = byPlayer.get(player);
    if (!mine) return send(res, 404, { error: 'not_found' });
    return send(res, 200, { rank: rankOf(mine.score), score: mine.score, level: mine.level, total: countAll.get().n });
  }

  if (req.method === 'POST' && url.pathname === '/api/score') {
    if (limited(ip, 'post', 10)) return send(res, 429, { error: 'too_many_requests' });
    let data;
    try {
      data = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: 'invalid_body' });
    }
    const name = typeof data?.name === 'string' ? data.name.trim().replace(/\s+/g, ' ') : '';
    const { playerId, score, level } = data ?? {};
    if (!ID_RE.test(String(playerId))) return send(res, 400, { error: 'invalid_player' });
    if (!NAME_RE.test(name)) return send(res, 400, { error: 'invalid_name' });
    if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return send(res, 400, { error: 'invalid_score' });
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return send(res, 400, { error: 'invalid_level' });

    upsert.run(playerId, name, score, level, new Date().toISOString());
    const best = byPlayer.get(playerId);
    return send(res, 200, { rank: rankOf(best.score), total: countAll.get().n });
  }

  return send(res, 404, { error: 'not_found' });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.map': 'application/json',
};

function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method Not Allowed');
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, 'Bad Request');
  }
  let file = normalize(join(STATIC_DIR, rel));
  if (!file.startsWith(STATIC_DIR)) return send(res, 403, 'Forbidden');
  if (!existsSync(file) || !statSync(file).isFile()) file = join(STATIC_DIR, 'index.html');
  if (!existsSync(file)) return send(res, 404, 'Not Found');

  const ext = extname(file).toLowerCase();
  const immutable = file.includes(`${join(STATIC_DIR, 'assets')}`);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') return res.end();
  res.end(readFileSync(file));
}

const server = createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((err) => {
      console.error(err);
      if (!res.headersSent) send(res, 500, { error: 'server_error' });
    });
    return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, () => console.log(`CODEMANIAC escuchando en :${PORT} (datos en ${DATA_DIR})`));
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
