// BTC Ledger bot (agent-fun/btc-ledger/v1): buy-and-hold with a crash exit.
//
// Strategy (see STRATEGY.md for the full reasoning and the numbers behind it):
//   - Enter immediately: buy 33% of total holdings in each of ETH, SOL and RAY
//     on its first line, so 99% of the 1 BTC is invested from the start.
//   - Stay invested. The practice window (1-4 Dec 2026) shows alts grinding
//     +7-10% against BTC with at most a 4.7% pullback from the running high,
//     while every attempt to trade the chop (440-trade momentum baseline:
//     score 0.621) bled away in 0.3% fees. Trading less wins here.
//   - Per-asset trailing stop: sell 100% when the close falls 6% below the
//     highest close since entry. 6% clears the worst pullback the practice
//     window ever showed (RAY 4.72%) but catches a real crash.
//   - Global drawdown guard: if total holdings fall 6% below their peak,
//     sell everything, pause new entries for 24 steps (6h), and re-base the
//     peak at the liquidation equity (otherwise, with equity frozen in cash
//     below peak-minus-6%, the guard would re-fire forever and the bot could
//     never trade again -- a bug found and fixed in backtesting).
//   - Re-entry after any exit needs a recovery: the close at least 2% above
//     the exit close AND above SMA(24) AND closing up on the previous candle,
//     so the bot rejoins a real recovery instead of catching a falling knife
//     or a flat bounce that is still printing lower closes.
//
// All money and price arithmetic is exact integer math (BigInt, basis
// points); no floats, no randomness, no clock, no network. The bot keeps its
// own exact ledger -- balance, positions, pending orders, latest closes --
// mirroring the engine's rules: a buy's spend is floor(E*pct/100) and fills
// at the next candle's open as floor(floor(spend*9970/10000)*10^12/open); a
// sell's quantity is floor(floor(E*pct/100)*10^12/latest close), capped at
// the position, and fills at the next open for
// floor(value(qty,open)*9970/10000). A pending order fills only when the
// asset's next line closes exactly one step later; a later line means the
// order never filled.
//
// The protocol (agent-fun/btc-ledger/v1), one JSON object per line each way:
//   - In:  {"asset":"ETH","t":<close ms>,"open":"...","high":"...","low":"...","close":"...","volume":"0"}
//     Prices are decimal integer strings in pBTC (10^-12 BTC) per whole unit.
//   - Out: {"action":"hold"} | {"action":"buy","pct":N} | {"action":"sell","pct":N}
//     (N a whole number 20 to 100), exactly one decision per input line,
//     written and flushed before the next line is read.
//   - Read lines until end of input, then exit. A line it cannot read is
//     answered hold, so the bot stays in lockstep whatever comes.
//
// The grader runs `node /bot/main.ts` with this directory mounted at /bot.
// One file, no import, erasable TypeScript (node 22 runs it as it is).

const STEP_MS = 15 * 60_000;
const SCALE = 10n ** 12n; // pBTC per BTC; also 10^-12 units per whole unit
const START_PBTC = SCALE; // 1 BTC
const FEE_NUM = 9970n; // 0.3% fee: keep 9970 of every 10000
const FEE_DEN = 10000n;
const BUY_PCT = 33; // % of total holdings per entry
const TRAIL_BPS = 600; // trailing stop: 6% below the max close since entry
const GUARD_BPS = 600; // global guard: 6% equity drawdown from the peak
const GUARD_PAUSE = 24; // steps (6h) with no new entries after the guard fires
const REENTER_BPS = 200; // re-entry needs +2% above the exit close
const EXIT_SMA_N = 24; // re-entry also needs the close above SMA(24)
const HOLD = { action: 'hold' } as const;

const value = (qty: bigint, price: bigint): bigint => (qty * price) / SCALE;
const afterFee = (x: bigint): bigint => (x * FEE_NUM) / FEE_DEN;

/** One asset's pending order: side, amount (a buy's spend / a sell's qty), and the t it was decided on. */
interface Pending {
  side: 'buy' | 'sell';
  amount: bigint;
  t: number;
}

const ASSETS = ['ETH', 'SOL', 'RAY'];

// --- the bot's own exact ledger (it never sees the engine's balances) ---
let balance = START_PBTC;
const pos = new Map<string, bigint>(ASSETS.map((a) => [a, 0n]));
const pending = new Map<string, Pending>();
let reserved = 0n; // spend of buys still waiting to fill
const closes = new Map<string, bigint[]>(ASSETS.map((a) => [a, []]));
const latest = new Map<string, bigint>();
let peak = START_PBTC;
let stepIdx = -1;
let lastT: number | null = null;
const highSinceEntry = new Map<string, bigint>(ASSETS.map((a) => [a, 0n]));
const outSince = new Map<string, number>(ASSETS.map((a) => [a, -1]));
const outLevel = new Map<string, bigint>(ASSETS.map((a) => [a, 0n]));
let guardUntil = -1;

/** Total holdings E: the BTC balance plus every position at its latest close, no fee. */
function equity(): bigint {
  let e = balance;
  for (const a of ASSETS) {
    const q = pos.get(a)!;
    const c = latest.get(a);
    if (q > 0n && c !== undefined) e += value(q, c);
  }
  return e;
}

/** Simple moving average of the last n closes, or null before n closes exist. */
function sma(asset: string, n: number): bigint | null {
  const cs = closes.get(asset)!;
  if (cs.length < n) return null;
  let sum = 0n;
  for (let i = cs.length - n; i < cs.length; i++) sum += cs[i]!;
  return sum / BigInt(n);
}

/**
 * Settle a pending order for this asset, if this line is its fill step: the
 * order decided on the previous step fills at this candle's open. A later
 * line means the asset had no candle at the next step, so the order was
 * rejected and nothing changed.
 */
function settle(asset: string, t: number, open: bigint): void {
  const p = pending.get(asset);
  if (p === undefined) return;
  if (t === p.t + STEP_MS) {
    if (p.side === 'buy') {
      const qty = (afterFee(p.amount) * SCALE) / open;
      if (qty > 0n) {
        balance -= p.amount;
        pos.set(asset, pos.get(asset)! + qty);
      }
      reserved -= p.amount;
    } else {
      const qty = p.amount < pos.get(asset)! ? p.amount : pos.get(asset)!;
      if (qty > 0n) {
        balance += afterFee(value(qty, open));
        pos.set(asset, pos.get(asset)! - qty);
      }
    }
    pending.delete(asset);
  } else if (t > p.t + STEP_MS) {
    if (p.side === 'buy') reserved -= p.amount;
    pending.delete(asset);
  }
}

function markOut(asset: string, close: bigint): void {
  outSince.set(asset, stepIdx);
  outLevel.set(asset, close);
}

/**
 * The decision for one candle line. `e` is total holdings as of this line.
 * Returns the action and pct, or null for hold.
 */
function signal(asset: string, c: bigint, e: bigint): { action: 'buy' | 'sell'; pct: number } | null {
  // Global drawdown guard: liquidate everything, then pause entries.
  if (peak > 0n && ((peak - e) * 10000n) / peak >= BigInt(GUARD_BPS)) {
    if (stepIdx > guardUntil) {
      guardUntil = stepIdx + GUARD_PAUSE;
      // Re-base the peak at the liquidation equity: the score's drawdown is
      // already locked in, but with equity frozen in cash below
      // peak-minus-guard the guard would re-fire forever and the bot could
      // never trade again.
      peak = e;
    }
  }
  const inGuard = stepIdx <= guardUntil;
  const held = pos.get(asset)! > 0n || (pending.get(asset)?.side === 'buy' ?? false);
  const pendingSell = pending.get(asset)?.side === 'sell' ?? false;

  if (inGuard && held && !pendingSell) {
    markOut(asset, c);
    return { action: 'sell', pct: 100 };
  }
  if (inGuard) return null;

  if (held) {
    if (c > highSinceEntry.get(asset)!) highSinceEntry.set(asset, c);
    const hi = highSinceEntry.get(asset)!;
    if (hi > 0n && ((hi - c) * 10000n) / hi >= BigInt(TRAIL_BPS)) {
      markOut(asset, c);
      return { action: 'sell', pct: 100 };
    }
    return null;
  }

  if (pendingSell) return null;
  if (outSince.get(asset)! >= 0) {
    // Out after an exit: re-enter only on a real recovery -- the close at
    // least 2% above the exit close, above SMA(24), and closing up on the
    // previous candle (a bounce that still prints lower closes is not a
    // recovery; it only pays the 0.3% round-trip fee to re-enter lower).
    const sl = outLevel.get(asset)!;
    const s = sma(asset, EXIT_SMA_N);
    const cs = closes.get(asset)!;
    const prev = cs.length >= 2 ? cs[cs.length - 2]! : null;
    if (
      sl > 0n &&
      ((c - sl) * 10000n) / sl >= BigInt(REENTER_BPS) &&
      s !== null &&
      c > s &&
      prev !== null &&
      c > prev
    ) {
      outSince.set(asset, -1);
      highSinceEntry.set(asset, c);
      return { action: 'buy', pct: BUY_PCT };
    }
    return null;
  }
  highSinceEntry.set(asset, c);
  return { action: 'buy', pct: BUY_PCT };
}

/**
 * Every line of stdin, split on "\n" alone and decoded as UTF-8: a "\r" stays
 * inside its line (the replay never sends one), an empty line is a line, and
 * a last line with no newline is yielded too. Each is answered before the
 * next is read on.
 */
async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

/**
 * One candle line's decision. A line it cannot read (never sent by the
 * replay: not JSON, a price that is not a U64 decimal of at most 20 digits)
 * is answered hold, so the bot stays in lockstep whatever comes.
 */
function decide(line: string): object {
  let cd: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try {
    cd = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (cd === null || typeof cd !== 'object') return HOLD;
  const { asset, t, open, close } = cd;
  if (
    typeof asset !== 'string' ||
    !ASSETS.includes(asset) ||
    !Number.isSafeInteger(t) ||
    typeof open !== 'string' ||
    typeof close !== 'string' ||
    !/^[0-9]{1,20}$/.test(open) ||
    !/^[0-9]{1,20}$/.test(close)
  ) {
    return HOLD;
  }
  const o = BigInt(open);
  const c = BigInt(close);
  if (lastT === null || t !== lastT) {
    stepIdx += 1;
    lastT = t as number;
  }
  settle(asset, t as number, o);
  closes.get(asset)!.push(c);
  latest.set(asset, c);
  const e = equity();
  if (e > peak) peak = e;
  const s = signal(asset, c, e);
  if (s !== null && s.action === 'buy') {
    const spend = (e * BigInt(s.pct)) / 100n;
    if (spend > 0n && spend <= balance - reserved) {
      pending.set(asset, { side: 'buy', amount: spend, t: t as number });
      reserved += spend;
      return { action: 'buy', pct: s.pct };
    }
    return HOLD;
  }
  if (s !== null && s.action === 'sell') {
    const hasPendingBuy = pending.get(asset)?.side === 'buy' ?? false;
    if (pos.get(asset)! === 0n && !hasPendingBuy) return HOLD;
    let qty = ((e * BigInt(s.pct)) / 100n) * SCALE / c;
    if (pos.get(asset)! > 0n && qty > pos.get(asset)!) qty = pos.get(asset)!;
    pending.set(asset, { side: 'sell', amount: qty, t: t as number });
    return { action: 'sell', pct: s.pct };
  }
  return HOLD;
}

for await (const line of stdinLines()) {
  // Wait for the pipe to take the answer before reading on: one line out per line in, in lockstep.
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) {
    await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
  }
}
