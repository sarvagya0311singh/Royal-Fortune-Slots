// client/src/core/money.ts — Tier 1, kernel. The one money formatter.
//
// Today: `formatCoins`, and (step 21) `fitText` — the one formatter and the one
// fitter, used by the balance, the win box and (at step 22) the bet value, so the
// separator rule and the no-stretch rule each hold in exactly one place. Later:
// unchanged in shape; step 22 applies `fitText` to the bet value.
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

// ---------------------------------------------------------------------------
// `fitText` — §9.5 and §1.5: THE BOX NEVER GROWS; THE TYPE SHRINKS. Step 21.
// ---------------------------------------------------------------------------
//
// ONE FITTER, like one formatter, and it lives beside the formatter for §9.5's
// reason: the balance, the bet value and the win box must all obey the rule the
// same way, and three private fitters would be three rules within a step.
//
// IT IS HANDED A RULER RATHER THAN OWNING ONE. The kernel imports no renderer,
// and the two renderers measure differently: the Pixi bar's `BitmapText.width`
// is the `.fnt` file's advance sum, exactly (step 21's finding on debt 6 — the
// displacement is in Y only), and the DOM bar's is the web font through a
// canvas `measureText`. Each view passes its own `measure`; the rule is here.

/** How wide `text` renders at `size` px, in logical pixels. Supplied per renderer. */
export type MeasureText = (text: string, size: number) => number;

/**
 * TEMPORARY DEBUG, step 21: how many times `fitText` has actually measured.
 * §9.5 says format on change; this step extends it to measuring, and the count
 * is how that is shown rather than said. Read through `window.slotStats()`.
 */
let fitCalls = 0;
export function fitTextCalls(): number {
  return fitCalls;
}

/**
 * The largest type size, no bigger than `fullSize`, at which `text` fits in
 * `maxWidth`. **It never returns a size larger than `fullSize`, and it never
 * widens anything** — the box is fixed art, and the only thing that moves is
 * the type (§1.5, §9.5).
 *
 * The first guess is proportional, which is EXACT for a bitmap font (every
 * advance scales linearly with size). A web font's hinting can make it a hair
 * off, so the guess is checked and stepped down a quarter pixel at a time until
 * it fits — bounded, so a ruler that lies cannot hang the caller.
 */
export function fitText(text: string, maxWidth: number, fullSize: number, measure: MeasureText): number {
  fitCalls += 1;
  const full = measure(text, fullSize);
  if (full <= maxWidth) return fullSize;
  let size = Math.floor(((fullSize * maxWidth) / full) * 100) / 100;
  for (let i = 0; i < 40 && measure(text, size) > maxWidth; i++) size -= 0.25;
  return size;
}

/**
 * `fitText`, cached — for anything that re-fits on every change, like a
 * counter. §9.5's "never call the formatter inside the ticker" applied to
 * measuring: a rollup changes its string every frame, and measuring sixty times
 * a second would be worse than formatting.
 *
 * **KEYED ON THE STRING'S SHAPE, NOT THE STRING, WHEN THE DIGITS ARE TABULAR.**
 * If every digit has the same advance, then `53,659,060` and `53,660,000` are
 * the same width by construction, so they need the same size, and the cache key
 * replaces every digit with `0`. A 940,000 rollup then measures once per DIGIT
 * COUNT rather than once per frame. It checks this itself instead of trusting
 * it: `0123456789` and `0000000000` must measure the same, once, when the fitter
 * is made — otherwise the key is the plain string and every change measures.
 */
export function createTextFitter(
  maxWidth: number,
  fullSize: number,
  measure: MeasureText,
): { fit: (text: string) => number; tabular: boolean } {
  const tabular = measure('0123456789', fullSize) === measure('0000000000', fullSize);
  const cache = new Map<string, number>();
  return {
    tabular,
    fit(text: string): number {
      const key = tabular ? text.replace(/[0-9]/g, '0') : text;
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
      const size = fitText(text, maxWidth, fullSize, measure);
      // Bounded: the keys are string SHAPES, a few dozen at most in practice;
      // this only stops an adversarial stream of distinct strings growing it.
      if (cache.size >= 64) cache.clear();
      cache.set(key, size);
      return size;
    },
  };
}
