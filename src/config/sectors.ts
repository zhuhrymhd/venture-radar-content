/**
 * Fixed sector list for tags.sector in data files. Add a sector here (with its
 * curated hashtags) before using it; unknown sectors fail validation.
 * Hashtags: CamelCase, no near-duplicates (e.g. #AI only, not #ArtificialIntelligence).
 */

export const SECTORS = {
  ai: { label: "AI", hashtags: ["#AI"] },
  fintech: { label: "Fintech", hashtags: ["#FinTech"] },
  insurtech: { label: "Insurtech", hashtags: ["#InsurTech"] },
  healthtech: { label: "Healthtech", hashtags: ["#HealthTech"] },
  biotech: { label: "Biotech", hashtags: ["#Biotech", "#LifeSciences"] },
  climate: { label: "Climate tech", hashtags: ["#ClimateTech", "#Sustainability"] },
  energy: { label: "Energy", hashtags: ["#EnergyTransition", "#CleanEnergy"] },
  mobility: { label: "Mobility", hashtags: ["#Mobility", "#EVs"] },
  logistics: { label: "Logistics", hashtags: ["#Logistics", "#SupplyChain"] },
  saas: { label: "SaaS", hashtags: ["#SaaS", "#B2BSoftware"] },
  cybersecurity: { label: "Cybersecurity", hashtags: ["#Cybersecurity"] },
  devtools: { label: "Dev tools", hashtags: ["#DevTools"] },
  data: { label: "Data", hashtags: ["#DataEngineering"] },
  ecommerce: { label: "E-commerce", hashtags: ["#ECommerce", "#RetailTech"] },
  proptech: { label: "Proptech", hashtags: ["#PropTech", "#RealEstate"] },
  edtech: { label: "Edtech", hashtags: ["#EdTech"] },
  foodtech: { label: "Foodtech", hashtags: ["#FoodTech"] },
  agritech: { label: "Agritech", hashtags: ["#AgriTech"] },
  deeptech: { label: "Deep tech", hashtags: ["#DeepTech"] },
  robotics: { label: "Robotics", hashtags: ["#Robotics", "#Automation"] },
  hardware: { label: "Hardware", hashtags: ["#Hardware"] },
  semiconductors: { label: "Semiconductors", hashtags: ["#Semiconductors"] },
  spacetech: { label: "Space tech", hashtags: ["#SpaceTech"] },
  defence: { label: "Defence tech", hashtags: ["#DefenceTech"] },
  legaltech: { label: "Legal tech", hashtags: ["#LegalTech"] },
  hrtech: { label: "HR tech", hashtags: ["#HRTech", "#FutureOfWork"] },
  govtech: { label: "Govtech", hashtags: ["#GovTech"] },
  gaming: { label: "Gaming", hashtags: ["#Gaming", "#GameDev"] },
  media: { label: "Media", hashtags: ["#MediaTech"] },
  consumer: { label: "Consumer", hashtags: ["#ConsumerTech"] },
  crypto: { label: "Crypto", hashtags: ["#Web3", "#Blockchain"] },
} as const;

export type Sector = keyof typeof SECTORS;
export const SECTOR_IDS = Object.keys(SECTORS) as [Sector, ...Sector[]];
