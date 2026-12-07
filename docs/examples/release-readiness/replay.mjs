#!/usr/bin/env node
// Replays the release-readiness example: one ship, one hold, one fail, each read from `100x verify`.
// It copies fixture/ into a new git repo in the temp folder, so this checkout is never touched.
// It needs node and git. It needs no network, no account and no key.
//   node docs/examples/release-readiness/replay.mjs          run it and remove the temp repo
//   node docs/examples/release-readiness/replay.mjs --keep   leave the temp repo in place to read
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const CLI = path.join(ROOT, 'bin', '100x.mjs');
const ID = 'amount-exact-cents';
const keep = process.argv.includes('--keep');

const work = fs.mkdtempSync(path.join(os.tmpdir(), '100x-release-readiness-'));
const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull, GIT_TERMINAL_PROMPT: '0', GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z' };
// The fixed dates make the candidate revision the same on every machine. Later revisions hold ledger times, so they differ.
const gitId = ['-c', 'user.name=release-example', '-c', 'user.email=release-example@example.invalid', '-c', 'commit.gpgsign=false'];

function sh(cmd, args, show = true) {
  const r = spawnSync(cmd, args, { cwd: work, env, encoding: 'utf8' });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
  if (show) {
    console.log(`$ ${cmd === process.execPath ? 'node' : cmd} ${args.map((a) => (a === CLI ? 'bin/100x.mjs' : /\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}`);
    if (out) console.log(out.replace(/^/gm, '  '));
    console.log(`  (exit ${r.status})`);
  }
  return { status: r.status, out };
}
const x100 = (...args) => sh(process.execPath, [CLI, ...args]);
const git = (...args) => sh('git', [...gitId, ...args], false);
const commit = (message) => {
  git('add', '-A');
  const r = git('commit', '-q', '-m', message);
  if (r.status !== 0) throw new Error(`git commit failed: ${r.out}`);
  return git('rev-parse', 'HEAD').out;
};
const ledgerRow = () => {
  const [head, ...rows] = fs.readFileSync(path.join(work, 'verify', 'ledger.tsv'), 'utf8').trim().split('\n').map((l) => l.split('\t'));
  const row = rows.find((r) => r[0] === ID);
  return Object.fromEntries(head.map((name, i) => [name, row?.[i]]));
};

const results = [];
function expect(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'as expected' : 'NOT as expected'}: ${name}. ${detail}\n`);
}

try {
  fs.cpSync(path.join(HERE, 'fixture'), work, { recursive: true });
  if (git('init', '-q').status !== 0) throw new Error('git init failed');

  console.log('== 1. The candidate: a change to how tally reads amounts ==');
  const candidate = commit('candidate: tally reads typed amounts to the exact cent');
  console.log(`candidate revision ${candidate}\n`);
  x100('verify', 'add', ID, '--kind', 'postcondition', '--property', 'parseAmount returns the exact whole cents of a typed amount, and refuses anything else with the reason', '--covers', 'src/parse-amount.mjs', '--command', 'node verify/check.mjs', '--level', 'sampled');
  const mutate = x100('verify', 'mutate', ID, '--min', '100');
  const ran = x100('verify', 'run', ID);
  x100('verify', 'sync', ID, '--note', 'read src/parse-amount.mjs and verify/check.mjs at the candidate revision');
  const ship = x100('verify', 'status');
  const row = ledgerRow();
  expect('SHIP. The check holds on the candidate revision',
    mutate.status === 0 && ran.status === 0 && ship.status === 0 && row.status === 'holds' && candidate.startsWith(row.commit) && row.red === `verify/red/${ID}.txt`,
    `mutate exit ${mutate.status}, run exit ${ran.status}, status exit ${ship.status}. Ledger row: status ${row.status}, commit ${row.commit}, covers_hash ${row.covers_hash}, red ${row.red}`);
  commit('evidence: ledger for the candidate');

  console.log('== 2. The covered code changes after the check passed ==');
  const file = path.join(work, 'src', 'parse-amount.mjs');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('/^(\\d+)', '/^\\+?(\\d+)'));
  const changed = commit('change: accept a leading + on an amount');
  console.log(`new revision ${changed}\n`);
  const hold = x100('verify', 'status');
  expect('HOLD. The evidence is stale, so the change waits for a new run and sync',
    hold.status !== 0 && /stale\s+amount-exact-cents/.test(hold.out) && ledgerRow().commit === row.commit,
    `status exit ${hold.status}. The ledger still names ${row.commit}, and the code under it is now ${changed.slice(0, 7)}`);

  console.log('== 3. A deliberately broken fixture ==');
  fs.copyFileSync(path.join(HERE, 'broken', 'parse-amount.mjs'), file);
  const broken = commit('broken: read amounts as floats and round down');
  console.log(`broken revision ${broken}\n`);
  const fail = x100('verify', 'run', ID);
  const after = x100('verify', 'status');
  expect('FAIL. The check catches the broken code',
    fail.status !== 0 && /FAIL/.test(fail.out) && /"0\.29"\) gave 28/.test(fail.out) && after.status !== 0 && ledgerRow().status === 'broken',
    `run exit ${fail.status}, status exit ${after.status}, ledger status ${ledgerRow().status}`);
} catch (error) {
  results.push({ name: 'replay finished', ok: false, detail: error.message });
  console.log(`NOT as expected: the replay stopped. ${error.message}`);
} finally {
  if (keep) console.log(`temp repo kept at ${work}`);
  else fs.rmSync(work, { recursive: true, force: true });
}

const ok = results.length === 3 && results.every((r) => r.ok);
console.log(`replay ${ok ? 'ok' : 'FAILED'}: ${results.filter((r) => r.ok).length} of 3 outcomes as expected (ship, hold, fail)`);
process.exit(ok ? 0 : 1);
