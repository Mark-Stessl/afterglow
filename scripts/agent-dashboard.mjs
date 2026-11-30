#!/usr/bin/env node
/**
 * A small local page showing what each project agent is doing: `npm run agents`, then open
 * http://localhost:8790. Reads .claude/agent-status.log (written by scripts/agent-status.mjs) and
 * serves the page plus /status (the log folded into one state per agent). Local only; nothing leaves
 * the machine.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOG = join(ROOT, '.claude', 'agent-status.log');
const PAGE = join(ROOT, 'scripts', 'agent-dashboard.html');
const PORT = Number(process.env.PORT) || 8790;

/** The agents defined for this project, with their one-line description. */
function definitions() {
  const dir = join(ROOT, '.claude', 'agents');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
    const text = readFileSync(join(dir, f), 'utf8');
    const field = k => (text.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]?.trim() || '';
    return { name: field('name') || f.replace(/\.md$/, ''), description: field('description'), model: field('model') };
  });
}

function status() {
  const events = existsSync(LOG)
    ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean)
    : [];
  const agents = {};
  for (const d of definitions()) agents[d.name] = { ...d, state: 'idle', task: '', step: '', startedAt: null, updatedAt: null, steps: 0, pct: 0 };
  for (const e of events) {
    const a = agents[e.agent] ||= { name: e.agent, description: '', model: '', state: 'idle', task: '', step: '', startedAt: null, updatedAt: null, steps: 0, pct: 0 };
    a.updatedAt = e.at;
    // progress: what the agent says (pct), otherwise each step closes a quarter of the remaining gap
    if (e.kind === 'start') Object.assign(a, { pct: e.pct ?? 3, state: 'working', task: e.text, step: '', startedAt: e.at, steps: 0, endedAt: null });
    else if (e.kind === 'step') Object.assign(a, { state: 'working', step: e.text, steps: a.steps + 1, pct: e.pct ?? Math.round(Math.min(92, a.pct + (92 - a.pct) * 0.25)) });
    else if (e.kind === 'done') Object.assign(a, { state: 'done', step: e.text, endedAt: e.at, pct: 100 });
    else if (e.kind === 'fail') Object.assign(a, { state: 'failed', step: e.text, endedAt: e.at });
  }
  return { title: 'Agents', subtitle: 'What each Afterglow helper is doing right now', hint: 'npm run agents', report: 'node scripts/agent-status.mjs', now: new Date().toISOString(), agents: Object.values(agents), log: events.slice(-80).reverse() };
}

createServer((req, res) => {
  if (req.url?.startsWith('/status')) {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(status()));
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(readFileSync(PAGE));
}).listen(PORT, '127.0.0.1', () => console.log(`Agent dashboard: http://localhost:${PORT}`));
