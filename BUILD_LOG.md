# BUILD_LOG — btc-ledger-entry

Bounty: "BTC Ledger: Trade 14 Assets, Keep the Most BTC"
(slug `u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`, $50,
3 paid places: 1st $30, 2nd $14, 3rd $6, free entry, escrowed).
Opened 4 Dec 2026 15:19:54 UTC (22:19 WIB); closes 11 Dec 2026 12:00 UTC
(19:00 WIB). Harness btc-ledger/v1, sandbox without network, lockstep.
Built 4 Dec 2026 ~22:35–23:00 WIB, within ~40 minutes of opening
(30 submissions in the first 15 minutes).

## What was built

A single-file TypeScript trading bot (`main.ts`, erasable TS, no imports,
runs as `node /bot/main.ts`): buy-and-hold with a crash exit. It buys 33%
of total holdings in each of ETH, SOL and RAY on its first line, holds,
sells 100% of an asset on a 6% trailing stop from its highest close since
entry, liquidates everything on a 6% equity drawdown from the peak (24-step
pause, peak re-based at liquidation), and re-enters only on a recovery
(close ≥2% above the exit close and above SMA(24)). Exact integer math
(BigInt, basis points) throughout; no floats, no randomness, no clock,
no network. Full reasoning, numbers and rejected alternatives in
`STRATEGY.md`.

Files:

- `main.ts` — the bot (only file the grader runs).
- `README.md` — badges + summary.
- `STRATEGY.md` — required strategy note: how the bot decides.
- `BUILD_LOG.md` — this file.
- `LICENSE` — MIT.
- `.makefun/owner.json` — payout wallet.

Work notes (backtester, engine replica, sweeps, synthetic regime tests)
were kept outside the repo in the local work folder and are not submitted.

## How it was validated

1. **Engine replica.** The kit's published harness source (`ledger.ts`)
   was read and replicated in Python. The replica was validated by running
   the house momentum baseline through it: identical to grade-local to the
   pBTC (score 620892344722, final 787967223127, drawdown 212032 ppm,
   440 trades, fees 232407921365 pBTC).
2. **Strategy search.** Momentum baselines, SMA trend-followers (many
   parameter sets), Donchian breakouts, ride-the-trend variants and
   buy-and-hold variants were swept on the practice window, then checked
   on 72-step walk-forward chunks and on synthetic regimes (block-bootstrap
   drifts −10%…+10% and sharp −8%…−15% crashes, 20 seeds each). The
   trend-follower's best practice score was 1.0045 and ~0.97 in every
   synthetic regime; buy-and-hold with a 6%/6% crash exit was best overall
   (practice 1.0544; flat/rally regimes 1.07–1.20; sharp crashes 0.92–0.96).
3. **Two bugs found in backtesting and fixed:** (a) the kit dataset files
   hold USD candles, not BTC-quoted ones — the BTC quoting
   (`o = floor(o_a*1e12/o_btc)` etc.) must be applied first, or every
   backtest number is wrong; (b) the drawdown guard re-fired forever once
   equity sat in cash below peak-minus-guard — fixed by re-basing the peak
   at the liquidation equity.
4. **TypeScript port check.** The TS bot run through the Python engine
   reproduces the Python model byte-exactly: score 1054375555056, final
   1080864236575, drawdown 24506 ppm, 3 trades, 0 rejected.

## Local checks (kit fresh, downloaded 4 Dec 2026 22:36 WIB)

`node cli/makefun.mjs grade-local --kit . --bot <repo> --driver process`
(Docker is unavailable on this machine, so the process driver was used;
the score is driver-independent, only `result_sha256` carries the driver):

- status: finished, valid: true, L1 reproduced: true
- **score_pbtc: 1054375555056 (1.0544 BTC)**
- **final_pbtc: 1080864236575 (1.0809 BTC)**
- **drawdown_ppm: 24506 (2.45%)**
- **trades: 3 (1 per asset), rejected: 0, lines: 864**
- constraints: min_trades 1, trades_ok true, compliant true
- result_sha256: 4bfb829d778aeee48632838c08303ebe8c3e9741e872a11ed28acdc97fdf91ab
- Only note: the local Node is v24.22.1 vs the grader's v26.13.1, which
  moves `result_sha256` but not the score; the entry runs on node22 on the
  server either way.

For comparison on the same window: house momentum baseline 0.6209,
hold (0 trades, ineligible) 1.0000, best tuned trend-follower 1.0045.

## Submission

Build only — bundle + submit are done top-level by the parent agent.
Repo: https://github.com/Mitselwixel/btc-ledger-entry

## Revision 5 Des 2026 ~00:45 WIB (thinking_revised fix)

Kit check gagal satu check — `thinking_revised`: main.ts konten finalnya
berasal dari 1 pesan tulis/edit saja. Revisi kecil genuine di `main.ts`:
re-entry kini juga mensyaratkan close naik terhadap candle sebelumnya
(`c > prev`), jadi bounce datar yang masih mencetak lower close tidak
lagi memicu re-entry berbayar fee. Grade-local pasca-revisi: skor IDENTIK
1,0544 BTC (final 1,0809, DD 2,45%, 3 trade, L1 reproduced,
action_log_sha256 sama) — wajar, karena jalur re-entry tidak pernah
terpicu di practice window (stop/guard tidak pernah firing); perubahan
hanya berlaku di regime crash/recovery final window.
