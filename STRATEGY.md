# STRATEGY.md — how this bot decides

## The setup

The bot reads one JSON candle line per asset (ETH, SOL, RAY, in that order)
per 15-minute step and answers exactly one JSON decision per line. Prices
are integer strings in pBTC (10^-12 BTC) per whole unit of the asset. It
starts with 1 BTC. A buy of N% spends floor(total-holdings × N/100) and
fills at the next candle's open of that asset; a sell of N% sells that much
at the latest close (or the whole position if smaller) and also fills at
the next open. Every trade pays a 0.3% fee. At the end, all positions are
force-sold at the latest close with the same fee. The score is final BTC ×
(1 − worst drawdown of the equity curve).

## The strategy, in one paragraph

Be invested, but only once the trend confirms, and get out only when
something is really wrong. The bot buys 33% of total holdings in each of
ETH, SOL and RAY — equal weight, fully invested — but only after that
asset's close rises above its 24-candle simple moving average (SMA(24)).
Once invested it holds through all ordinary chop: the only exits are a 6%
trailing stop below the highest close since entry, or a 6% global
drawdown guard that liquidates everything and pauses new entries for 24
steps (6 hours). After any exit, re-entry needs a real recovery: the close
at least 2% above the exit close, above SMA(24), and closing up on the
previous candle.

## Why this shape (evidence, not taste)

The practice window (1–4 Dec 2026) was flat for two days and then a
one-day +9–12% grind across all three assets. Against that shape:

- **Being invested wins; trading the chop loses.** Every active family
  tested — 15-minute momentum with flip exits, RSI mean-reversion,
  dip ladders, pullback riders — scored below plain buy-and-hold on the
  practice window AND on fresh Binance data. At 0.3% per trade and a 20%
  minimum size, the fee and whipsaw eat the 15-minute edge. (The kit's
  own 440-trade momentum baseline scores 0.621.)
- **The entry filter earns its keep.** Buying at the open means paying
  the fee to sit through two flat days. Waiting for close > SMA(24)
  enters just before the day-3 grind and lifts the practice score from
  1.0544 (immediate entry) to 1.0630.
- **Equal weight, not concentration.** ETH-only scored best on practice
  (1.0682) but worst on both fresh windows (0.9634, 0.9522) — a
  concentration bet, not an edge. Equal weight had the best worst-case
  fresh-window score of everything tested.
- **Stops above the noise.** The practice window's worst pullback was
  4.73% (RAY). A 6% trailing stop and 6% guard sit above that; tighter
  stops (3–4%) and guards (1.5–2%) demonstrably fire on noise and lose
  money. Neither fires on the practice window — they exist for the final
  window, where a real crash is possible.

## Exactness and determinism

All money and price arithmetic is exact integer math (`BigInt`, pBTC):
no floats anywhere. The bot keeps its own ledger — balance, positions,
pending orders, latest closes — mirroring the engine's rules exactly
(fill at the next open, 0.3% fee, a buy sized to what the balance can
actually cover after other buys still waiting to fill). There is no
randomness, no clock, and no network, so two runs on the same candles
give byte-identical decisions (verified: the kit's local grader regrade
reproduced the action log byte for byte).

## What it does not do

It does not chase the practice window's specific swings. A
perfect-foresight oracle scores 1.4945 on practice, and the leaderboard's
top entries sit near it — but that timing is fitted to 1–4 Dec data and
cannot transfer to the final window (11–14 Dec), which is recorded after
entries close. This bot takes the robust part (ride the trend, diversify,
protect against a crash) and leaves the fitted part alone.
