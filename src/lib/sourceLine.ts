import { formatDate } from "./dates";
import type { TypedSource } from "./dataFile";

/** Data-slide source line: official sources first; names sharing a date are grouped: "A; B, 9 Dec 2026". */
export const sourceLine = (sources: readonly TypedSource[]) => {
  const sorted = [...sources].sort((a, b) => (a.type === b.type ? 0 : a.type === "official" ? -1 : 1));
  const groups: { date: string; names: string[] }[] = [];
  for (const s of sorted) {
    const g = groups.find((x) => x.date === s.date);
    if (g) {
      if (!g.names.includes(s.name)) g.names.push(s.name);
    } else groups.push({ date: s.date, names: [s.name] });
  }
  // Non-breaking spaces keep each date on one line.
  return groups.map((g) => `${g.names.join("; ")}, ${formatDate(g.date).replace(/ /g, " ")}`).join("; ");
};

/** The source a log row points to: the first official one, else the first. */
export const primarySource = <S extends TypedSource>(sources: readonly S[]): S =>
  sources.find((s) => s.type === "official") ?? sources[0];
