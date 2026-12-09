/**
 * Fixed sector list for tags.sector in data files. Add a sector here (with its
 * curated hashtags) before using it; unknown sectors fail validation.
 */

export const SECTORS = {
  ai: { label: "AI", hashtags: ["#artificialintelligence", "#ai"] },
  fintech: { label: "Fintech", hashtags: ["#fintech"] },
  insurtech: { label: "Insurtech", hashtags: ["#insurtech"] },
  healthtech: { label: "Healthtech", hashtags: ["#healthtech", "#digitalhealth"] },
  biotech: { label: "Biotech", hashtags: ["#biotech", "#lifesciences"] },
  climate: { label: "Climate tech", hashtags: ["#climatetech", "#sustainability"] },
  energy: { label: "Energy", hashtags: ["#energytransition", "#cleanenergy"] },
  mobility: { label: "Mobility", hashtags: ["#mobility", "#evs"] },
  logistics: { label: "Logistics", hashtags: ["#logistics", "#supplychain"] },
  saas: { label: "SaaS", hashtags: ["#saas", "#b2bsoftware"] },
  cybersecurity: { label: "Cybersecurity", hashtags: ["#cybersecurity"] },
  devtools: { label: "Dev tools", hashtags: ["#developertools", "#devtools"] },
  data: { label: "Data", hashtags: ["#data", "#dataengineering"] },
  ecommerce: { label: "E-commerce", hashtags: ["#ecommerce", "#retailtech"] },
  proptech: { label: "Proptech", hashtags: ["#proptech", "#realestate"] },
  edtech: { label: "Edtech", hashtags: ["#edtech"] },
  foodtech: { label: "Foodtech", hashtags: ["#foodtech"] },
  agritech: { label: "Agritech", hashtags: ["#agritech", "#agtech"] },
  deeptech: { label: "Deep tech", hashtags: ["#deeptech"] },
  robotics: { label: "Robotics", hashtags: ["#robotics", "#automation"] },
  hardware: { label: "Hardware", hashtags: ["#hardware"] },
  semiconductors: { label: "Semiconductors", hashtags: ["#semiconductors"] },
  spacetech: { label: "Space tech", hashtags: ["#spacetech"] },
  defence: { label: "Defence tech", hashtags: ["#defencetech"] },
  legaltech: { label: "Legal tech", hashtags: ["#legaltech"] },
  hrtech: { label: "HR tech", hashtags: ["#hrtech", "#futureofwork"] },
  govtech: { label: "Govtech", hashtags: ["#govtech"] },
  gaming: { label: "Gaming", hashtags: ["#gaming", "#gamedev"] },
  media: { label: "Media", hashtags: ["#mediatech"] },
  consumer: { label: "Consumer", hashtags: ["#consumertech"] },
  crypto: { label: "Crypto", hashtags: ["#web3", "#blockchain"] },
} as const;

export type Sector = keyof typeof SECTORS;
export const SECTOR_IDS = Object.keys(SECTORS) as [Sector, ...Sector[]];
