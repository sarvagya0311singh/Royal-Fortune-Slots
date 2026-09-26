// client/src/core/money.ts — Tier 1, kernel. The one money formatter.
//
// Today: formatCoins only. Later: step 21 adds fitText(text, maxWidth), tabular
// figures and the credit/debit counters, all of which call through here so the
// separator rule holds in exactly one place. None of that is here yet.
//
// It is kernel because the balance, the bet value and the win box must all
// print a number the same way (§9.5); a formatter living inside any one of them
// would be three formatters within a step or two.

// The locale is PINNED, and that is the whole point of the constant.
// `new Intl.NumberFormat()` with no locale follows the machine's settings, so
// the same balance renders "5,198,500" here and "5.198.500" on a German laptop
// or "5 198 500" on a French one. §9.5 requires comma separators at every
// magnitude — not "whatever the operating system prefers".
const COIN_FORMAT = new Intl.NumberFormat('en-US');

/**
 * TEMPORARY DEBUG, step 20: how many times `formatCoins` has run on this page
 * load. §9.5 says "never call the formatter inside the ticker — format on
 * change, cache the string", and a count is the only way to show that is true
 * rather than say so. Read through `window.slotStats()`. A number, not an
 * assertion, for the reason `slotModelStats` gives.
 */
let formatCalls = 0;
export function formatCoinsCalls(): number {
  return formatCalls;
}

/**
 * Format a whole-coin amount for display: 5198500 → "5,198,500".
 *
 * Full comma separators at every magnitude, and never an abbreviation —
 * `10,000,000`, not `10M` (§9.5). The reason is debugging: an abbreviated
 * number hides the difference between a good win and a great one, and hides an
 * off-by-a-factor-of-ten bug completely.
 *
 * Throws on anything that is not a finite integer. Coins are whole integers by
 * §9.1, so a fraction or a NaN here is a programmer error upstream, and a
 * formatter that quietly prints "NaN" or "1,234.567" in the balance pill would
 * hide it. Failing loudly is the same choice the asset loader makes for an
 * unknown id.
 */
export function formatCoins(coins: number): string {
  if (!Number.isInteger(coins)) {
    throw new Error(
      `formatCoins: coins must be a finite integer, got ${String(coins)}. ` +
        'Coins are whole integers (ARCHITECTURE §9.1).',
    );
  }
  formatCalls += 1;
  return COIN_FORMAT.format(coins);
}
