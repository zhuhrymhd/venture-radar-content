/**
 * Template registry: name → component + schema + kind.
 * "data" slides (Light*) must carry a SourceLine (their schema requires `source`).
 */

import React from "react";
import type { z } from "zod";
import type { SlideContext } from "./context";
import { DarkHero } from "./DarkHero";
import { DarkStatement } from "./DarkStatement";
import { LightEventList } from "./LightEventList";
import { LightFacts } from "./LightFacts";
import { LightFundList } from "./LightFundList";
import { LightRanking } from "./LightRanking";
import { LightStatGrid } from "./LightStatGrid";
import { LightText } from "./LightText";
import { Outro } from "./Outro";
import {
  darkHeroSchema,
  darkStatementSchema,
  lightEventListSchema,
  lightFactsSchema,
  lightFundListSchema,
  lightRankingSchema,
  lightStatGridSchema,
  lightTextSchema,
  outroSchema,
} from "./schemas";

type Entry = {
  schema: z.ZodType;
  kind: "dark" | "data" | "outro";
  component: React.FC<{ props: any; ctx: SlideContext }>;
};

export const templates = {
  DarkHero: { schema: darkHeroSchema, kind: "dark", component: DarkHero },
  DarkStatement: { schema: darkStatementSchema, kind: "dark", component: DarkStatement },
  LightFacts: { schema: lightFactsSchema, kind: "data", component: LightFacts },
  LightRanking: { schema: lightRankingSchema, kind: "data", component: LightRanking },
  LightText: { schema: lightTextSchema, kind: "data", component: LightText },
  LightEventList: { schema: lightEventListSchema, kind: "data", component: LightEventList },
  LightFundList: { schema: lightFundListSchema, kind: "data", component: LightFundList },
  LightStatGrid: { schema: lightStatGridSchema, kind: "data", component: LightStatGrid },
  Outro: { schema: outroSchema, kind: "outro", component: Outro },
} satisfies Record<string, Entry>;

export type TemplateName = keyof typeof templates;
export const TEMPLATE_NAMES = Object.keys(templates) as TemplateName[];
