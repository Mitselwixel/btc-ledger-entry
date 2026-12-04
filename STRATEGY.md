# STRATEGY.md — BTC Ledger: Trade 14 Assets, Keep the Most BTC

## The problem

The bot starts with 1 BTC, trades ETH, SOL and RAY against BTC on 15-minute
candles, pays 0.3% per trade, fills at the next candle's open, and is scored
`final BTC × (1 − worst drawdown)` over 288 steps. The final window
(11–14 Dec 2026) is recorded *after* entries close, so the bot must
generalise: whatever it does has to survive a 3-day window it has never seen.

## What the practice window teaches (1–4 Dec 2026, 288 steps)

- Alts **rose 7–10% against BTC** (ETH +9.4%, SOL +7.0%, RAY +9.6%), almost
  all of it in the last 18 hours (chunk 3: +10–11%), after three flat, choppy
  days. BTC itself crashed −11.4% in USD over the same days; alts fell less,
  so alts/BTC rose.
- The moves are **slow grinds, not spikes**: chunk 3 rose almost
  monotonically, +10% over 72 steps, with a maximum pullback from the running
  high of 2.0% (ETH), 2.6% (SOL), 3.8% (RAY). Over the whole window the worst
  pullback from a running high was 4.72% (RAY).
- 15-minute volatility is ~0.5% per candle with **near-zero autocorrelation**,
  so one-candle momentum is noise. The house momentum baseline (buy 20% on an
  up candle, sell 100% on a down candle) makes 440 trades, pays 0.232 BTC in
  fees, finishes at 0.788 BTC with a 21.2% drawdown: **score 0.6209**.
- Simply holding 1 BTC (no trades) scores 1.0000 — but takes no prize, since
  an entry needs at least one filled trade.

## The strategy: buy-and-hold with a crash exit

1. **Enter immediately.** Buy 33% of total holdings in each asset on its
   first line: 99% invested from step 0. No warmup, no confirmation filter —
   every filter tested (SMA crossovers, return thresholds, Donchian
   breakouts) entered the practice rally 12–24 steps late and gave back the
   first 3–4% of the move, then got shaken out by 2–4% pullbacks.
2. **Stay invested.** No exits in chop. Exits cost 0.6% per round trip plus
   next-open slippage, and in a grind-up market the re-entry always comes
   higher than the exit.
3. **Per-asset trailing stop, 6%.** Sell 100% when the close falls 6% below
   the highest close since entry. 6% clears the worst pullback practice ever
   showed (4.72%) with headroom, but catches a real crash: in synthetic
   sharp-crash tests (−12% in 6 hours) the stop lifts the score from 0.859
   (pure hold) to ~0.92–0.94.
4. **Global drawdown guard, 6%.** If total holdings fall 6% below their
   peak, sell everything and pause new entries for 24 steps (6h). The peak
   is re-based at the liquidation equity when the guard fires: with equity
   frozen in cash below peak-minus-6%, the guard would otherwise re-fire
   forever and the bot could never trade again (a bug found in backtesting
   that cost ~0.04 score in crash tests before the fix).
5. **Re-entry only on a real recovery.** After any exit, buy again only when
   the close is at least 2% above the exit close **and** above SMA(24).
   This rejoins a V-shaped recovery but does not catch a falling knife.

A "confirmed downtrend" exit (close under SMA(24) plus a −2.5%/−3% 12-candle
return) was tested and **rejected**: at −2.5% it fired inside the practice
window's chop and cost 0.015 score; at −3% it added nothing over the
trailing stop in crash tests. Simpler is better here — every extra trigger
is another chance to fire on noise.

## Why not trend-following?

A tuned SMA trend-follower (fast 6 / slow 12, 4-candle return ≥ 0.5%,
trailing stop, guard) scores **1.0045** on practice and ~0.97 in every
synthetic regime (drifts −10% to +10%, sharp crashes): it never wins big
and never loses big. Buy-and-hold-with-a-crash-exit scores **1.0544** on
practice, 1.07–1.20 in flat/rally regimes (block-bootstrap, 20 seeds each),
and 0.92–0.96 in sharp crashes — close behind the trend-follower there,
far ahead everywhere else. With 3 paid places and ~30 entries, the strategy
that wins is the one that is far ahead in the most likely regimes, not the
one that is never last.

## Robustness checks (all in the work notes, `work/`)

- **Practice window:** score **1.0544** (final 1.0809 BTC, worst drawdown
  2.45%, 3 trades, 0 rejected, fees 0.003 BTC on fills). The trailing stop
  and guard never fired — the protection is untested by practice, which is
  exactly why it was validated on synthetic regimes instead.
- **Block-bootstrap regimes** (practice 15-min returns resampled, 20 seeds
  per drift): drift 0% → mean 1.070; +5% → 1.136; +10% → 1.195; −5% →
  1.011; −10% → 0.950. Pure hold is within 0.006 of these everywhere — the
  stops cost almost nothing when they do not fire.
- **Sharp crashes** (−8% to −15% in 6–12h, flat or partial recovery):
  0.92–0.96 vs 0.86–0.93 for pure hold and ~0.97 for the trend-follower.
- **Parameter sensitivity:** trail/guard 500–800 bps all score 1.0544 on
  practice; 400 bps trail fires on practice noise (1.0437) and is too tight.
  The chosen 600/600 sits in the middle of the flat region.

## Implementation notes

- One file, `main.ts`, erasable TypeScript, no imports, no floats, no
  randomness, no clock, no network. All amounts are `BigInt` (pBTC,
  10^-12 BTC); percentages are basis points of exact integers.
- The bot keeps its own exact ledger (balance, positions, pending orders,
  latest closes) mirroring the engine: a buy's spend is
  `floor(E*pct/100)`, filled at the next open as
  `floor(floor(spend*9970/10000)*10^12/open)`; a sell's quantity is
  `floor(floor(E*pct/100)*10^12/latest close)`, capped at the position.
  A pending order fills only when the asset's next line closes exactly one
  step later; a later line means it never filled.
- A line it cannot parse is answered `hold`, so the bot stays in lockstep.
- The TypeScript bot was verified against an independent Python replica of
  the house engine (built from the kit's published `ledger.ts`): identical
  results to the pBTC on the practice window, and the replica itself was
  validated by reproducing the house momentum baseline's grade-local result
  exactly (score 620892344722, final 787967223127, drawdown 212032 ppm,
  440 trades).
