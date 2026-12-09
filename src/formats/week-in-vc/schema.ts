/**
 * Optional weekly note: data/week-in-vc/<monday>.json. Only for things code
 * can't compute: an optional analysis (opinion) and switching the sector slide off.
 * Every number on the post comes from the funding log.
 */

import { z } from "zod";

const text = z.string().trim().min(1);

export const weekNoteSchema = z.strictObject({
  sample: z.boolean().optional(),
  /** Default true: include the "Sector watch" slide (computed counts). */
  sectorWatch: z.boolean().optional(),
  /** Opinion → "Analysis" slide + "Our read:" in the caption. */
  analysis: z.strictObject({ headline: text, body: text }).optional(),
});

export type WeekNote = z.infer<typeof weekNoteSchema>;
