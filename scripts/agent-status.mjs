#!/usr/bin/env node
/**
 * The project agents (.claude/agents) report what they are doing here, one line per event, for the
 * dashboard (scripts/agent-dashboard.mjs). Appending one short line at a time keeps several agents
 * writing at once from overwriting each other.
 *
 *   node scripts/agent-status.mjs <agent> start "what I was asked to do"
 *   node scripts/agent-status.mjs <agent> step  "what I am doing now" [percent]
 *   node scripts/agent-status.mjs <agent> done  "what came out of it"
 *   node scripts/agent-status.mjs <agent> fail  "what went wrong"
 *   node scripts/agent-status.mjs --clear        (empty the log)
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOG = join(dirname(fileURLToPath(import.meta.url)), '..', '.claude', 'agent-status.log');
const [agent, kind, ...rest] = process.argv.slice(2);

if (agent === '--clear') { mkdirSync(dirname(LOG), { recursive: true }); writeFileSync(LOG, ''); process.exit(0); }
if (!agent || !['start', 'step', 'done', 'fail'].includes(kind)) {
  console.error('usage: node scripts/agent-status.mjs <agent> <start|step|done|fail> "text"');
  process.exit(1);
}
mkdirSync(dirname(LOG), { recursive: true });
// an optional last number is how far along the work is (0–100), for the progress bar
const last = rest.at(-1);
const pct = rest.length > 1 && /^\d{1,3}%?$/.test(last ?? '') ? Math.min(100, parseInt(last, 10)) : undefined;
if (pct !== undefined) rest.pop();
const text = rest.join(' ').replace(/\s+/g, ' ').trim().slice(0, 300);
appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), agent, kind, text, ...(pct !== undefined ? { pct } : {}) }) + '\n');
