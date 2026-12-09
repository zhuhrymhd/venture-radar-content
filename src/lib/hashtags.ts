/**
 * Generic curated-hashtag picker: takes candidates in priority order (all from
 * curated config lists), dedupes, caps at `max`, then fills up to `min` from
 * `general`. Formats decide the priority order.
 */
export const pickHashtags = (o: {
  ordered: readonly (string | null | undefined)[];
  general: readonly string[];
  min: number;
  max: number;
}): string[] => {
  const out: string[] = [];
  for (const t of o.ordered) if (t && !out.includes(t) && out.length < o.max) out.push(t);
  for (const t of o.general) if (out.length < o.min && !out.includes(t)) out.push(t);
  return out;
};
