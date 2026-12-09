/**
 * Test composition: proves auto-fit and formatting behave. Rendered by
 * `npm test` (scripts/test-components.mjs). If any assertion fails, it throws
 * during render, so the test run fails.
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { useFontsLoaded } from "../../brand/fonts";
import { colors, fontFamilies, typeScale } from "../../brand/tokens";
import { formatMoney } from "../../lib/money";
import { Headline } from "../Headline";
import { useContentWidth } from "../SafeArea";
import { parseAccent, stripAccent } from "../text/accent";
import { fitLines, TextOverflowError, type FitSpec } from "../text/fit";

type Result = { name: string; pass: boolean; detail: string };

/** Text that cannot fit in 4 lines at the minimum size. Also used by the overflow test. */
export const IMPOSSIBLE_HEADLINE =
  "Northwind AI, a Rotterdam-based freight compliance start-up founded in 2021, raises a €25M Series A led by Harbor Lane Capital with Lumen Ventures";

/** Needs more than 4 lines at the max size, fits at a smaller size. */
export const LONG_HEADLINE =
  "Climate start-ups in Europe raised [[more capital in Q3]] than in all of last year";

export const FitHeadlineOverflow: React.FC = () => <Headline text={IMPOSSIBLE_HEADLINE} />;

const runTests = (width: number): Result[] => {
  const h = typeScale.headline;
  const spec = (text: string): FitSpec => ({
    component: "Headline",
    text,
    fontFamily: h.family,
    fontWeight: h.weight,
    letterSpacing: h.letterSpacing,
    maxWidth: width,
    maxLines: 4,
    maxSize: h.max,
    minSize: h.min,
  });
  const results: Result[] = [];
  const check = (name: string, fn: () => string) => {
    try {
      results.push({ name, pass: true, detail: fn() });
    } catch (e) {
      results.push({ name, pass: false, detail: (e as Error).message });
    }
  };
  const assert = (cond: boolean, msg: string) => {
    if (!cond) throw new Error(msg);
  };

  check("Short headline keeps the max size", () => {
    const r = fitLines(spec("Northwind AI raises [[€25M]]"));
    assert(r.fontSize === h.max, `expected ${h.max}px, got ${r.fontSize}px`);
    return `${r.fontSize}px, ${r.lines.length} line(s)`;
  });

  check("Long headline shrinks below max, stays ≥ min, ≤ 4 lines", () => {
    const text = LONG_HEADLINE;
    const atMax = fitLines({ ...spec(text), minSize: h.max, maxLines: 99 });
    const r = fitLines(spec(text));
    assert(atMax.lines.length > 4, `test text should need > 4 lines at ${h.max}px, needs ${atMax.lines.length}`);
    assert(r.fontSize < h.max && r.fontSize >= h.min, `size ${r.fontSize}px not in [${h.min}, ${h.max})`);
    assert(r.lines.length <= 4, `${r.lines.length} lines`);
    return `${atMax.lines.length} lines at ${h.max}px → ${r.fontSize}px, ${r.lines.length} lines`;
  });

  check("Text that can't fit throws a clear error naming it", () => {
    try {
      fitLines(spec(IMPOSSIBLE_HEADLINE));
    } catch (e) {
      assert(e instanceof TextOverflowError, `wrong error type: ${(e as Error).name}`);
      const msg = (e as Error).message;
      assert(msg.includes(IMPOSSIBLE_HEADLINE), "message does not name the text");
      assert(msg.includes(`${h.min}px`), "message does not mention the minimum size");
      return `threw: ${msg.slice(0, 70)}…`;
    }
    throw new Error("did not throw");
  });

  check("Accent markup parses and strips", () => {
    const parts = parseAccent("What if capital moves [[faster than the market]]?");
    assert(parts.length === 3 && parts[1].accent && parts[1].text === "faster than the market", "bad parts");
    assert(stripAccent("a [[b]] c") === "a b c", "strip failed");
    let threw = false;
    try {
      parseAccent("broken [[markup");
    } catch {
      threw = true;
    }
    assert(threw, "unbalanced brackets did not throw");
    return "3 parts; unbalanced brackets throw";
  });

  check("Money formatting is consistent", () => {
    const cases: [number, string, string][] = [
      [25_000_000, "EUR", "€25M"],
      [1_200_000_000, "USD", "$1.2B"],
      [50_000_000, "AED", "AED 50M"],
      [800_000, "GBP", "£800K"],
      [1_250_000_000, "USD", "$1.25B"],
      [10_000_000, "EUR", "€10M"],
      [9_500_000, "EUR", "€9.5M"],
      [120_000_000, "CHF", "CHF 120M"],
    ];
    for (const [amount, currency, expected] of cases) {
      const got = formatMoney({ amount, currency });
      assert(got === expected, `${amount} ${currency}: expected ${expected}, got ${got}`);
    }
    return cases.map((c) => c[2]).join("  ");
  });

  return results;
};

export const HeadlineFitTest: React.FC = () => {
  const loaded = useFontsLoaded();
  const width = useContentWidth();
  if (!loaded) return null;
  const results = runTests(width);
  for (const r of results) console.log(`[test] ${r.pass ? "PASS" : "FAIL"} ${r.name}: ${r.detail}`);
  const failed = results.filter((r) => !r.pass);
  if (failed.length) {
    throw new Error(`${failed.length} component test(s) failed:\n${failed.map((f) => `- ${f.name}: ${f.detail}`).join("\n")}`);
  }
  return (
    <AbsoluteFill style={{ backgroundColor: colors.white, padding: 64, fontFamily: fontFamilies.body, color: colors.ink }}>
      <div style={{ fontSize: 44, fontWeight: 700, marginBottom: 32 }}>Component tests: all {results.length} passed</div>
      {results.map((r) => (
        <div key={r.name} style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 30, fontWeight: 600 }}>
            <span style={{ color: colors.navy }}>PASS</span> {r.name}
          </div>
          <div style={{ fontSize: 24, color: colors.muted, marginTop: 6 }}>{r.detail}</div>
        </div>
      ))}
      <div style={{ marginTop: 24, fontSize: 24, color: colors.muted }}>Long headline, auto-fitted:</div>
      <div style={{ marginTop: 12, padding: 24, backgroundColor: colors.deepNavy, width: width + 48 }}>
        <Headline
          static
          text={LONG_HEADLINE}
        />
      </div>
    </AbsoluteFill>
  );
};
