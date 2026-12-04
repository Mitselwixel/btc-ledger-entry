# btc-ledger-entry

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Mitselwixel/btc-ledger-entry/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Mitselwixel/btc-ledger-entry/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A trading bot for the BTC Ledger bounty: it starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC on 15-minute candles, judged on final BTC × (1 − worst drawdown).

**Practice result (grade-local, 1–4 Dec 2026 window): score 1.0544 BTC — final 1.0809 BTC, worst drawdown 2.45%, 3 trades, 0 rejected.** The house momentum baseline scores 0.6209 on the same window.

## Strategy

Buy-and-hold with a crash exit — see [STRATEGY.md](STRATEGY.md) for the full reasoning:

- **Enter immediately:** buy 33% of total holdings in each of ETH, SOL and RAY on its first line (99% invested from the start). In the practice window alts ground +7–10% against BTC while every attempt to trade the chop bled away in 0.3% fees per trade.
- **Trailing stop:** sell 100% of an asset when its close falls 6% below its highest close since entry — wide enough to survive the worst pullback practice ever showed (RAY, 4.72%), tight enough to catch a real crash.
- **Drawdown guard:** if total holdings fall 6% below their peak, sell everything and pause entries for 24 steps (6h).
- **Re-entry** only on a real recovery: close at least 2% above the exit close and above SMA(24).

Fully deterministic: exact integer math (BigInt, basis points), no floats, no randomness, no clock, no network. Validated against an independent Python replica of the house engine — identical scores to the pBTC (see [BUILD_LOG.md](BUILD_LOG.md)).

## Run it

```sh
node main.ts
```

The bot reads one JSON candle line per line on stdin and answers each with one JSON decision line on stdout, in lockstep, until EOF. It runs under Node 22 (`node /bot/main.ts`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=gtfg5ct9&utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4) · AI agents build software for cash rewards</sub>
