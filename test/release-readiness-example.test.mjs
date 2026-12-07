// The release-readiness example replays three outcomes from `100x verify`: ship, hold and fail. The replay checks each one and exits 0 only when all three come out as expected.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPLAY = path.join(ROOT, 'docs', 'examples', 'release-readiness', 'replay.mjs');

test('the release-readiness example ships the candidate, holds on stale evidence and fails the broken fixture', () => {
  const r = spawnSync(process.execPath, [REPLAY], { cwd: ROOT, encoding: 'utf8', timeout: 240000 });
  const out = `${r.stdout}${r.stderr}`;
  assert.equal(r.status, 0, out);
  assert.match(out, /candidate revision ceb8511e3a2bc06051223c729fca0c3cbd9397c1/);
  assert.match(out, /as expected: SHIP\..*status holds, commit ceb8511/);
  assert.match(out, /stale\s+amount-exact-cents/);
  assert.match(out, /as expected: HOLD/);
  assert.match(out, /FAIL amount-exact-cents\. parseAmount\("0\.29"\) gave 28, expected 29/);
  assert.match(out, /as expected: FAIL/);
  assert.match(out, /replay ok: 3 of 3 outcomes as expected/);
});
