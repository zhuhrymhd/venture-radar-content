/**
 * [[accent]] markup. Text inside double square brackets is the key phrase:
 *   "What if capital moves [[faster than the market]]?"
 * Parsed into words made of parts, so line-wrapping keeps accent spans intact.
 */

export type Part = { text: string; accent: boolean };
export type Word = { text: string; parts: Part[] };

const ACCENT_RE = /\[\[([\s\S]*?)\]\]/g;

/** Split into accent / plain segments. Throws on unbalanced brackets. */
export const parseAccent = (input: string): Part[] => {
  const parts: Part[] = [];
  let last = 0;
  for (const m of input.matchAll(ACCENT_RE)) {
    if (m.index! > last) parts.push({ text: input.slice(last, m.index), accent: false });
    parts.push({ text: m[1], accent: true });
    last = m.index! + m[0].length;
  }
  if (last < input.length) parts.push({ text: input.slice(last), accent: false });
  const leftover = parts.filter((p) => !p.accent).some((p) => p.text.includes("[[") || p.text.includes("]]"));
  if (leftover) throw new Error(`Unbalanced [[accent]] brackets in: "${input}"`);
  return parts;
};

/** Plain text with the markup removed. */
export const stripAccent = (input: string): string =>
  parseAccent(input)
    .map((p) => p.text)
    .join("");

/** Words (split on whitespace except non-breaking spaces), each keeping its accent parts. */
export const toWords = (input: string): Word[] => {
  const words: Word[] = [];
  let current: Part[] = [];
  const flush = () => {
    if (current.length) {
      words.push({ text: current.map((p) => p.text).join(""), parts: current });
      current = [];
    }
  };
  for (const part of parseAccent(input)) {
    // Non-breaking spaces (U+00A0) keep their words together (e.g. "9\u00A0Dec\u00A02026").
    const chunks = part.text.split(/([^\S\u00A0]+)/);
    for (const chunk of chunks) {
      if (chunk === "") continue;
      if (/^[^\S\u00A0]+$/.test(chunk)) {
        flush();
      } else {
        const prev = current[current.length - 1];
        if (prev && prev.accent === part.accent) prev.text += chunk;
        else current.push({ text: chunk, accent: part.accent });
      }
    }
  }
  flush();
  return words;
};
