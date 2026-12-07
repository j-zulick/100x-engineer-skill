# Release readiness for a CLI change

A maintainer has a change to a small command line tool and wants to know one thing: can it ship? This example answers with the ledger from `100x verify`. It shows three outcomes on one change:

- **Ship.** The check holds, and the ledger ties it to the candidate revision.
- **Hold.** Someone changes the covered code after the check passed. The evidence is now stale, so the change waits.
- **Fail.** A deliberately broken copy of the code goes in. The check fails and names the case.

Back to [verification](../../verification.md).

## The tool in the example

`tally` is made up. It adds amounts typed as text. The change under review is `parseAmount`, which reads an amount such as `12.34` and returns whole cents: `1234`. All data is synthetic.

| File | What it is |
|---|---|
| `fixture/src/parse-amount.mjs` | the candidate code |
| `fixture/verify/check.mjs` | the check for the row `amount-exact-cents`. It tries 8 amounts and 9 bad inputs, so it is sampled |
| `broken/parse-amount.mjs` | the broken copy. It reads the amount as a float and rounds down, so `0.29` becomes 28 cents |
| `replay.mjs` | runs the three outcomes and checks each one |

## Replay it

From a clean checkout of this repository, with Node 22 or newer and git:

```bash
node docs/examples/release-readiness/replay.mjs
```

It needs no network, no account and no key. It copies `fixture/` into a new git repo in the temp folder, so your checkout is never touched, and removes that repo at the end. Add `--keep` to leave it in place and read the ledger yourself. The replay exits 0 only when all three outcomes come out as expected.

## What each step runs, and what it proves

### 1. Ship

The candidate is committed with fixed dates, so its revision is `ceb8511e3a2bc06051223c729fca0c3cbd9397c1` on every machine. Then:

```text
100x verify add amount-exact-cents --kind postcondition ... --covers src/parse-amount.mjs --command "node verify/check.mjs" --level sampled
100x verify mutate amount-exact-cents --min 100
100x verify run amount-exact-cents
100x verify sync amount-exact-cents --note "..."
100x verify status
```

`mutate` plants 17 single edits in the candidate and the check catches all 17, so the check has been seen to fail. `run` passes on the code as it is. `sync` records the hash of the covered file and the revision. `status` exits 0 and the ledger row reads `holds` at commit `ceb8511`.

What it proves: on that revision, the 17 listed cases give the stated result, and the check catches every single edit the tool planted. It does not prove that every possible amount is read right. The level says so: sampled.

### 2. Hold

The covered file changes: it now accepts a leading `+`. The change is committed, and nobody runs the check again.

```text
100x verify status
stale   amount-exact-cents  the covered code changed after the last sync
```

`status` exits 1. The ledger still names `ceb8511`, and the code under it has moved. A green run from before the change no longer counts. The maintainer holds the release until someone reads the change, runs the check and syncs it.

### 3. Fail

The broken copy replaces the covered file.

```text
100x verify run amount-exact-cents
FAIL amount-exact-cents. parseAmount("0.29") gave 28, expected 29
FAIL amount-exact-cents. parseAmount("19.99") gave 1998, expected 1999
```

`run` and `status` both exit 1, and the row reads `broken`. A float bug of this kind passes most hand tests, because `12.34` happens to come out right.

## What it does not show

- The check is sampled. It covers the cases it lists.
- The replay runs `100x verify` and nothing else. It does not run `100x finish` or a review by a second model.
- The revisions after the candidate hold the ledger times, so they differ on each run.
