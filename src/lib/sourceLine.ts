import { formatDate } from "./dates";
import type { TypedSource } from "./dataFile";

type LineSource = { name: string; date: string; type: string };
const mediaLast = (a: LineSource, b: LineSource) => (a.type === "media" ? 1 : 0) - (b.type === "media" ? 1 : 0);

/** Data-slide source line: official (and company) sources first, media last; names sharing a date are grouped: "A; B, 9 Dec 2026". */
export const sourceLine = (sources: readonly LineSource[]) => {
  const sorted = [...sources].sort(mediaLast);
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
