/**
 * Copy guard vocabulary (src/lib/copyGuard.ts). Hype words are banned in all
 * published copy unless they appear inside an attributed quote:
 *   OK:   "This is a game-changing round," said CEO Jane Doe.
 *   FAIL: This game-changing round…
 * Each entry: the word as reported, and a case-insensitive pattern that also
 * matches its common forms.
 */

export const BANNED_WORDS: { word: string; pattern: RegExp }[] = [
  { word: "revolutionary", pattern: /\brevolution(ary|ise[sd]?|ize[sd]?|ising|izing)\b/i },
  { word: "game-changing", pattern: /\bgame[\s-]?chang(ing|er|ers)\b/i },
  { word: "unbelievable", pattern: /\bunbelievabl[ey]\b/i },
  { word: "disrupt", pattern: /\bdisrupt(s|ed|ing|ive|ion|or|ors)?\b/i },
  { word: "groundbreaking", pattern: /\bground[\s-]?breaking\b/i },
  { word: "cutting-edge", pattern: /\bcutting[\s-]edge\b/i },
  { word: "world-class", pattern: /\bworld[\s-]class\b/i },
  { word: "best-in-class", pattern: /\bbest[\s-]in[\s-]class\b/i },
  { word: "unprecedented", pattern: /\bunprecedented\b/i },
  { word: "incredible", pattern: /\bincredibl[ey]\b/i },
  { word: "mind-blowing", pattern: /\bmind[\s-]?blowing\b/i },
  { word: "paradigm shift", pattern: /\bparadigm[\s-]shift(s|ing)?\b/i },
  { word: "next-level", pattern: /\bnext[\s-]level\b/i },
  { word: "skyrocket", pattern: /\bsky[\s-]?rocket(s|ed|ing)?\b/i },
  { word: "massive", pattern: /\bmassive(ly)?\b/i },
  { word: "huge", pattern: /\bhuge\b/i },
  { word: "transformative", pattern: /\btransformative\b/i },
  { word: "seamless", pattern: /\bseamless(ly)?\b/i },
  { word: "visionary", pattern: /\bvisionar(y|ies)\b/i },
  { word: "trailblazing", pattern: /\btrail[\s-]?blaz(ing|er|ers)\b/i },
];
