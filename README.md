# BTC Ledger — SMA-filtered buy-and-hold with crash protection

A bot for the make.fun bounty **"BTC Ledger: Trade 14 Assets, Keep the Most
BTC"** (`u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`).

It starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC
on 15-minute candles, answering one JSON decision per candle line on stdin.
See `STRATEGY.md` for how it decides and `BUILD_LOG.md` for the method and
the measured backtest numbers.

## Run it

```sh
node main.ts < candles.jsonl
```

One JSON object in per line, one JSON decision out per line, then it exits
when stdin closes. Node 22, no dependencies, no network, no files written.

## Result (practice window, 1–4 Dec 2026, kit grade-local)

- **Score 1.0630 BTC** (final 1.0899 BTC, worst drawdown 2.47%, 3 trades,
  0 rejected decisions), reproduced byte-for-byte on regrade.
- The live entry this rebuilds from scores 1.0544 on the same window, so
  this is a small improvement — **not** a clear one, and out-of-sample
  (Binance ratios, 5–6 Dec) it scores below the live entry. See
  `BUILD_LOG.md`: this rebuild does **not** meet the bar for submitting
  over the live entry.

## Files

- `main.ts` — the entrypoint (Node 22 TypeScript, run as-is).
- `STRATEGY.md` — how the bot decides.
- `BUILD_LOG.md` — method, backtest numbers, and the submit decision.
- `LICENSE` — MIT.
- `.makefun/owner.json` — payout wallet claim.
