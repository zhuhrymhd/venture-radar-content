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
import { assertNoTypedFigures, fillPlaceholders } from "../../lib/placeholders";
import { computeTotal, DataRuleError, rankByAmount, type Fx } from "../../lib/totals";
import { validatePost } from "../../carousel/schema";
import samplePost from "../../../content/sample-funding-alert-northwind-ai.json";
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

  const FX: Fx = { base: "USD", rates: { EUR: 1.08, GBP: 1.27, AED: 0.2723 }, rateDate: "2026-12-08", source: "Test rates" };
  const expectThrow = (fn: () => unknown, includes: string): string => {
    try {
      fn();
    } catch (e) {
      assert(e instanceof DataRuleError, `wrong error type: ${(e as Error).name}`);
      assert((e as Error).message.includes(includes), `message lacks "${includes}": ${(e as Error).message}`);
      return (e as Error).message;
    }
    throw new Error("did not throw");
  };

  check("Total, same currency: exact sum", () => {
    const t = computeTotal([
      { amount: 25_000_000, currency: "EUR" },
      { amount: 9_500_000, currency: "EUR" },
    ]);
    assert(t.text === "€34.5M" && !t.approx, `got ${t.text} approx=${t.approx}`);
    return t.text;
  });

  check("Total, mixed currencies + fx: converted, marked approx. with base currency", () => {
    const t = computeTotal(
      [
        { amount: 1_200_000_000, currency: "USD" },
        { amount: 50_000_000, currency: "AED" },
        { amount: 25_000_000, currency: "EUR" },
      ],
      FX,
    );
    const expected = 1_200_000_000 + 50_000_000 * 0.2723 + 25_000_000 * 1.08;
    assert(Math.abs(t.money.amount - expected) < 1, `amount ${t.money.amount} ≠ ${expected}`);
    assert(t.approx && t.money.currency === "USD", "not approx/USD");
    assert(t.text === "approx. USD 1.24B", `got ${t.text}`);
    return t.text;
  });

  check("Total, mixed currencies without fx: throws", () =>
    expectThrow(() => computeTotal([{ amount: 1e6, currency: "USD" }, { amount: 1e6, currency: "EUR" }]), "fx"),
  );

  check("Total, fx missing a rate or source: throws", () => {
    expectThrow(
      () => computeTotal([{ amount: 1e6, currency: "USD" }, { amount: 1e6, currency: "CHF" }], FX),
      "no valid rate for CHF",
    );
    expectThrow(
      () => computeTotal([{ amount: 1e6, currency: "USD" }, { amount: 1e6, currency: "EUR" }], { ...FX, source: "" }),
      "fx.source",
    );
    return "missing CHF rate and empty source both throw";
  });

  check("Ranking is computed: sorted by converted amount; mixed without fx throws", () => {
    const items = [
      { company: "A", money: { amount: 20_000_000, currency: "EUR" } }, // $21.6M
      { company: "B", money: { amount: 21_000_000, currency: "USD" } }, // $21.0M
      { company: "C", money: { amount: 80_000_000, currency: "AED" } }, // $21.8M
    ];
    const order = rankByAmount(items, FX).map((i) => i.company).join("");
    assert(order === "CAB", `order ${order}`);
    expectThrow(() => rankByAmount(items), "rank");
    return `order ${order}; no-fx throws`;
  });

  check("Placeholders fill computed values; typed figures are rejected", () => {
    assert(fillPlaceholders("Total: {{total}}", { total: "€34.5M" }, "t") === "Total: €34.5M", "fill failed");
    expectThrow(() => fillPlaceholders("{{sum}}", { total: "x" }, "t"), "unknown placeholder");
    expectThrow(() => assertNoTypedFigures("Top 5 rounds: $1.5B raised", "t", ""), "hand-typed");
    expectThrow(() => assertNoTypedFigures("Up 40% this week", "t", ""), "hand-typed");
    assertNoTypedFigures("Top 5 rounds this week", "t", "");
    return "{{total}} filled; $1.5B and 40% rejected";
  });

  // --- Carousel validation -------------------------------------------------------
  type AnyPost = { [k: string]: unknown; slides: { template: string; props: Record<string, unknown> }[] };
  const clone = (): AnyPost => JSON.parse(JSON.stringify(samplePost));
  const invalid = (mutate: (p: AnyPost) => void, includes: string): string => {
    const p = clone();
    mutate(p);
    try {
      validatePost(p);
    } catch (e) {
      const msg = (e as Error).message;
      assert(msg.includes(includes), `message lacks "${includes}": ${msg}`);
      return includes;
    }
    throw new Error(`accepted an invalid post (expected "${includes}")`);
  };

  check("Carousel: sample post is valid", () => `${validatePost(clone()).slides.length} slides`);

  check("Carousel: invalid posts are rejected with clear messages", () => {
    const lightFacts = (p: AnyPost) => p.slides.find((s) => s.template === "LightFacts")!;
    const lightText = (p: AnyPost) => p.slides.find((s) => s.template === "LightText")!;
    const ranking = {
      template: "LightRanking",
      props: {
        label: "Week in VC",
        headline: "Top rounds: $1.5B raised",
        items: [{ company: "A", money: { amount: 1e6, currency: "USD" } }],
        source: "x",
      },
    };
    const msgs = [
      invalid((p) => p.slides.reverse(), "first slide must be DarkHero"),
      invalid((p) => p.slides.pop(), "last slide must be Outro"),
      invalid((p) => (p.slides = [p.slides[0]]), "at least 2 slides"),
      invalid((p) => (p.slides = [p.slides[0], ...Array(9).fill(p.slides[1]), p.slides[4]]), "at most 10 slides"),
      invalid((p) => delete lightFacts(p).props.source, "source"),
      invalid((p) => (p.slides[0].props.body = "Extra"), "body"),
      invalid((p) => (p.sources = []), "at least one source"),
      invalid((p) => delete (p.sources as { url?: string }[])[0].url, "url"),
      invalid((p) => (lightText(p).props.label = "Context"), "Analysis"),
      invalid((p) => p.slides.splice(1, 0, ranking), "hand-typed figure"),
      invalid((p) => (p.slides[4].props.tagline = "Book a call with Roads2Rome"), "must not promote"),
    ];
    return `${msgs.length} invalid cases rejected`;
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
