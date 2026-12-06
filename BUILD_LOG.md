# BUILD_LOG — btc-ledger-entry (rebuild v2, 6 Dec 2026)

Bounty: "BTC Ledger: Trade 14 Assets, Keep the Most BTC"
(slug `u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`, $50,
3 paid places: 1st $30, 2nd $14, 3rd $6, free entry, escrowed).
Opened 4 Dec 2026 15:19:54 UTC; closes 11 Dec 2026 12:00 UTC (19:00 WIB).
Final window 11–14 Dec 2026, recorded after entries close.

Rebuild ordered by the user 6 Dec 2026 14:28 WIB ("Perbaiki yang belum
masuk zona hadiah, langsung submit"). Live entry at rebuild time:
ID 01a24226-e558-72e3-bacf-0fa3bbd1e864, commit fbe71b21,
practice score 1.0544 BTC (final 1.0809, drawdown 2.45%, 3 trades),
rank 932/3745. Rank-10 line 1.4295, rank-50 line 1.1460 — top 3 only paid.

## What was rebuilt

`main.ts` rewritten from scratch (single-file TypeScript, no imports):
SMA-filtered equal-weight buy-and-hold with crash protection. Buys 33%
of total holdings in each of ETH, SOL and RAY, but only after that asset's
close rises above SMA(24); holds through chop; exits only on a 6% trailing
stop per asset or a 6% global drawdown guard (24-step pause, peak
re-based at liquidation); re-enters only on a real recovery (+2% above
the exit close, above SMA(24), closing up). Exact integer math (BigInt,
pBTC); no floats, no randomness, no clock, no network. Full reasoning in
`STRATEGY.md`.

Files (all rewritten fresh in this rebuild):

- `main.ts` — the bot (only file the grader runs).
- `README.md` — summary + result.
- `STRATEGY.md` — required strategy note: how the bot decides.
- `BUILD_LOG.md` — this file.
- `LICENSE` — MIT.
- `.makefun/owner.json` — payout wallet.
- `.gitignore` — excludes `__pycache__/` and `*.pyc`.

## How it was validated

1. **Kit fresh.** Downloaded 6 Dec 2026, sha256
   `abef91af05093b5cd33aac8ae70f07bca0d2c26986f172f50e14d1784fd7579a`
   (verified before extraction). RULES.txt read in full; the kit's
   published harness source (`sim/btc-ledger/ledger.ts`, `engine.ts`)
   was read to replicate the engine exactly.
2. **Exact replay harness.** A Node harness implementing the house
   engine in BigInt (BTC quoting `o = floor(o_a*1e12/o_btc)`, fills at
   next open, 0.3% fee, equity curve, `score = floor(F * e_w/peak_w)`).
   Validated by reproducing the house momentum baseline's grade-local
   result exactly (score 0.6209, final 0.7880, drawdown 21.20%,
   440 trades) and the live entry's (1.0544 / 1.0809 / 2.45% / 3 trades).
3. **Strategy search.** ~150 variants across families (buy-and-hold
   allocations, SMA entry filters, EMA trend entries, RSI
   mean-reversion, dip ladders, pullback riders, trailing stops
   3–8%, drawdown guards 1.5–6%) swept on the practice window.
4. **Out-of-sample (mandatory).** Public Binance klines (no key,
   data-api.binance.vision) for BTC/ETH/SOL/RAYUSDT, ratio-quoted the
   same way, three windows: Nov 28–Dec 4 (577 steps, overlaps practice),
   Nov 25–28 (289 steps, fully independent), Dec 5–6 09:00Z (133 steps,
   fully fresh). Any variant winning practice but failing fresh data was
   rejected as overfit.
5. **Oracle bound.** Perfect-foresight DP over {cash, ETH, SOL, RAY}
   with 0.3% switching fee: final 1.4990, score upper bound 1.4945.
   The leaderboard's top lines (rank-10 1.4295) sit near the oracle —
   reachable only with timing fitted to 1–4 Dec data, not transferable
   to the final window.

## Numbers

Practice window (1–4 Dec 2026, 288 steps) — kit grade-local,
`--driver process --worktree` (Docker unavailable on this machine;
the score is driver-independent, only `result_sha256` carries it):

- **This rebuild: score 1.0630 BTC (1063009616673 pBTC), final 1.0899
  BTC (1089891683021 pBTC), worst drawdown 2.47% (24664 ppm),
  3 trades (ETH 1, SOL 1, RAY 1), 0 of 864 decisions rejected.**
- L1 regrade reproduced byte for byte (deterministic: two runs gave
  identical decision logs). result_sha256:
  `ec193bd9ea63375554535240c69482f13e9f77b1a07093cb74718319f7cd5827`
  (carries this machine's node v24.22.1 vs the grader's v26.13.1;
  the entry itself runs on node22 on the server).
- Live entry on the same window: 1.0544 / 1.0809 / 2.45% / 3 trades.

Out-of-sample (same exact harness, bot run as a subprocess):

| window | this rebuild | live entry |
|---|---|---|
| Nov 28–Dec 4 (577 steps) | 1.0781 (F 1.1029, DD 2.24%) | 1.0777 |
| Nov 25–28 (289 steps) | 1.0019 (F 1.0192, DD 1.70%) | 0.9990 |
| Dec 5–6 09:00Z (133 steps, fresh) | 0.9860 (F 1.0155, DD 2.91%) | 1.0077 |

Best alternatives found, and why they were rejected:

- ETH-only buy-and-hold: practice 1.0682 (best) — but fresh windows
  0.9634 / 0.9522 (worst of the family). Concentration luck, rejected.
- ETH-heavy 50/30/20 + SMA filter: practice 1.0650 — fresh avg lower
  than live. Rejected.
- Trend entry EMA(12/48), momentum 0.3%, 33% per asset: practice
  1.0592, final 1.0860, DD 2.46% — fresh avg 1.0209 vs live 1.0281.
  Rejected.
- Dip ladders / mean-reversion / pullback riders (15–46 trades):
  practice 0.95–1.03, all below buy-and-hold; fees + whipsaw dominate.
  Rejected. More trades is not better here.
- Tight guards (1.5–2%) and tight trailing stops (3–4%): fire on
  noise and lose up to −0.11 score on practice. Rejected.

## Submit decision: DO NOT SUBMIT

The submit bar was: practice score CLEARLY above 1.0544, final above
1.0809, drawdown comparable or smaller. This rebuild meets the letter
on practice (+0.0086 score, +0.0090 final, DD 2.47% vs 2.45%) but
**not** clearly, and it fails out-of-sample where it matters: the fresh
Dec 5–6 window scores 0.9860 vs the live entry's 1.0077, and its
out-of-sample average (1.0220) is below the live entry's (1.0281).
By the brief's own rule — a strategy that wins on practice but fails on
fresh data is overfit and must be rejected — this rebuild must NOT
replace the live entry. The live entry (commit fbe71b21,
ID 01a24226-e558-72e3-bacf-0fa3bbd1e864) stays the submitted entry.

Honest distance check: top 3 needs a leap, not a tweak. The best
practice score among diversified, generalising strategies is ~1.06;
the rank-50 line is 1.1460 and rank-10 is 1.4295. Nothing found in
~150 variants comes close without fitting the practice window's
specific swings, which cannot transfer to the final window.

## Submission

Build only — bundle + submit are done top-level by the parent agent,
and per the numbers above this commit must NOT be submitted over the
live entry without new evidence.
Repo: https://github.com/Mitselwixel/btc-ledger-entry
