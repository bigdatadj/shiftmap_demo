// Domain types and constants, ported from the Lovable web app (src/lib/mock-data.ts, gates.tsx).

export type JobCategory =
  | "Cafes" | "Restaurants" | "Bars" | "Retail" | "Cleaning"
  | "Warehouse" | "Delivery" | "Events" | "Admin" | "Tutoring"
  | "Hotel" | "Farm Work" | "Packing Shed" | "Construction"
  | "Tourism" | "Resort" | "Aged Care" | "Childcare"
  | "Kitchen Hand" | "Housekeeping" | "Other";

export type EmploymentType = "Casual" | "Part-time" | "Contract" | "One-off shift" | "Full-time";
export type ShiftTime = "Morning" | "Afternoon" | "Evening" | "Overnight" | "Weekend";
export type JobStatus = "Draft" | "Active" | "Closed" | "Pending" | "Rejected";
export type ApplicationStatus = "Submitted" | "Reviewed" | "Shortlisted" | "Hired" | "Rejected";

export type SpecifiedWorkType =
  | "Plant and animal cultivation"
  | "Fishing and pearling"
  | "Tree farming and felling"
  | "Mining"
  | "Construction"
  | "Bushfire recovery"
  | "Tourism and hospitality (regional)";

export interface Job {
  id: string;
  employerId: string;
  title: string;
  business: string;
  category: JobCategory;
  employmentType: EmploymentType;
  shiftTimes: ShiftTime[];
  payMin: number;
  payMax: number;
  suburb: string;
  state: string;
  postcode: string;
  address: string;
  latitude: number;
  longitude: number;
  schedule: string;
  description: string;
  requirements: string[];
  benefits: string[];
  tags: string[];
  visaFriendly: boolean;
  noExperience: boolean;
  hiringToday: boolean;
  weekendAvailable: boolean;
  urgent: boolean;
  verifiedBusiness: boolean;
  abnProvided: boolean;
  fastResponse: boolean;
  visaExtensionPossible: boolean;
  specifiedWorkType?: SpecifiedWorkType;
  regionalArea: boolean;
  accommodationAvailable: boolean;
  transportAvailable: boolean;
  daysPossible88: boolean;
  monthsPossible6: boolean;
  sourceNote?: string;
  status: JobStatus;
  applications: number;
  postedDaysAgo: number;
  createdAt: string;
  updatedAt: string;
}

export const JOB_CATEGORIES: JobCategory[] = [
  "Cafes", "Restaurants", "Bars", "Retail", "Cleaning",
  "Warehouse", "Delivery", "Events", "Admin", "Tutoring",
  "Hotel", "Farm Work", "Packing Shed", "Construction",
  "Tourism", "Resort", "Aged Care", "Childcare",
  "Kitchen Hand", "Housekeeping", "Other",
];
export const EMPLOYMENT_TYPES: EmploymentType[] = ["Casual", "Part-time", "Contract", "One-off shift", "Full-time"];
export const SHIFT_TIMES: ShiftTime[] = ["Morning", "Afternoon", "Evening", "Overnight", "Weekend"];
export const DISTANCES = [1, 3, 5, 10, 20, 50];
export const AU_STATES = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "NT", "ACT"] as const;
export const SPECIFIED_WORK_TYPES: SpecifiedWorkType[] = [
  "Plant and animal cultivation", "Fishing and pearling", "Tree farming and felling",
  "Mining", "Construction", "Bushfire recovery", "Tourism and hospitality (regional)",
];
export const WORK_RIGHTS = [
  "Australian citizen",
  "Permanent resident",
  "Student visa (subclass 500)",
  "Working holiday (417 / 462)",
  "Temporary work visa",
  "Other",
] as const;
export const APPLICATION_STATUSES: ApplicationStatus[] = ["Submitted", "Reviewed", "Shortlisted", "Hired", "Rejected"];

// Quick-filter chips (used on the jobs screen)
export type ChipKey =
  | "All" | "Cafes" | "Restaurants" | "Retail" | "Cleaning" | "Warehouse"
  | "Delivery" | "Events" | "Admin" | "Tutoring" | "Farm Work" | "Hospitality"
  | "No Experience" | "Visa Friendly" | "$30+/hour" | "Hiring Today"
  | "Weekend Shifts" | "Visa Extension Jobs";

export const CATEGORY_CHIPS: { key: ChipKey; icon: string }[] = [
  { key: "All", icon: "✨" },
  { key: "Cafes", icon: "☕" },
  { key: "Restaurants", icon: "🍽️" },
  { key: "Retail", icon: "🛍️" },
  { key: "Cleaning", icon: "🧽" },
  { key: "Warehouse", icon: "📦" },
  { key: "Delivery", icon: "🛵" },
  { key: "Events", icon: "🎉" },
  { key: "Admin", icon: "💼" },
  { key: "Tutoring", icon: "📚" },
  { key: "Farm Work", icon: "🚜" },
  { key: "Hospitality", icon: "🍷" },
  { key: "No Experience", icon: "👋" },
  { key: "Visa Friendly", icon: "🛂" },
  { key: "$30+/hour", icon: "💰" },
  { key: "Hiring Today", icon: "⚡" },
  { key: "Weekend Shifts", icon: "📅" },
  { key: "Visa Extension Jobs", icon: "🌏" },
];

const HOSPITALITY_CATS: JobCategory[] = ["Cafes", "Restaurants", "Bars", "Hotel", "Kitchen Hand"];

export function matchesChip(job: Job, chip: ChipKey): boolean {
  switch (chip) {
    case "All": return true;
    case "Hospitality": return HOSPITALITY_CATS.includes(job.category);
    case "No Experience": return job.noExperience;
    case "Visa Friendly": return job.visaFriendly;
    case "$30+/hour": return job.payMin >= 30;
    case "Hiring Today": return job.hiringToday;
    case "Weekend Shifts": return job.shiftTimes.includes("Weekend") || job.weekendAvailable;
    case "Visa Extension Jobs": return job.visaExtensionPossible;
    case "Cafes": return job.category === "Cafes";
    case "Restaurants": return job.category === "Restaurants" || job.category === "Kitchen Hand";
    case "Retail": return job.category === "Retail";
    case "Cleaning": return job.category === "Cleaning" || job.category === "Housekeeping";
    case "Warehouse": return job.category === "Warehouse";
    case "Delivery": return job.category === "Delivery";
    case "Events": return job.category === "Events";
    case "Admin": return job.category === "Admin";
    case "Tutoring": return job.category === "Tutoring";
    case "Farm Work": return job.category === "Farm Work" || job.category === "Packing Shed";
  }
}

// ---------------------------------------------------------------------------------------------
// Plans (in-app purchase). Identifiers must match RevenueCat entitlements + App Store/Play products.
// Prices are NOT hard-coded: the paywall shows the store's localized price (Apple requires this).
// ---------------------------------------------------------------------------------------------
export type PlanId = "free" | "starter" | "growth" | "business" | "plus";
export type PlanName = "Free" | "Starter" | "Growth" | "Business" | "Plus";

export interface PlanDef {
  id: PlanId;
  name: PlanName;
  audience: "employer" | "seeker";
  entitlement: string | null; // RevenueCat entitlement identifier
  productId: string | null; // App Store / Google Play product id (monthly)
  activeJobLimit: number;
  rank: number;
  referencePriceAud: number; // from the web pricing page — only shown if the store price can't load
}

export const PLANS: PlanDef[] = [
  { id: "free", name: "Free", audience: "employer", entitlement: null, productId: null, activeJobLimit: 1, rank: 0, referencePriceAud: 0 },
  { id: "starter", name: "Starter", audience: "employer", entitlement: "starter", productId: "shiftmap_starter_monthly", activeJobLimit: 5, rank: 2, referencePriceAud: 49 },
  { id: "growth", name: "Growth", audience: "employer", entitlement: "growth", productId: "shiftmap_growth_monthly", activeJobLimit: 20, rank: 3, referencePriceAud: 99 },
  { id: "business", name: "Business", audience: "employer", entitlement: "business", productId: "shiftmap_business_monthly", activeJobLimit: 50, rank: 4, referencePriceAud: 199 },
  { id: "plus", name: "Plus", audience: "seeker", entitlement: "plus", productId: "shiftmap_plus_monthly", activeJobLimit: 0, rank: 1, referencePriceAud: 9.99 },
];

export const planByName = (n: string | null | undefined): PlanDef =>
  PLANS.find((p) => p.name === n) ?? PLANS[0];
export const planByEntitlement = (e: string): PlanDef | undefined => PLANS.find((p) => p.entitlement === e);

export type PremiumFeature =
  | "autoSchedule" | "replacements" | "shortageAlerts" | "analytics" | "extraJobs" | "unlimitedApplicants"
  | "multiLocation" | "moreEmployees"
  | "resumeFeedback" | "profileBoost" | "profileInsights" | "priorityAlerts" | "interviewPrep";

/** Which plan unlocks each feature. "Growth" = Growth or Business. */
export const FEATURE_PLAN: Record<PremiumFeature, "Growth" | "Plus"> = {
  autoSchedule: "Growth", replacements: "Growth", shortageAlerts: "Growth", analytics: "Growth",
  extraJobs: "Growth", unlimitedApplicants: "Growth", multiLocation: "Growth", moreEmployees: "Growth",
  resumeFeedback: "Plus", profileBoost: "Plus", profileInsights: "Plus", priorityAlerts: "Plus", interviewPrep: "Plus",
};

export function planUnlocks(plan: PlanName, feature: PremiumFeature): boolean {
  const need = FEATURE_PLAN[feature];
  if (need === "Plus") return plan === "Plus";
  return plan === "Growth" || plan === "Business";
}

export function statusTone(s: string): "success" | "warning" | "destructive" | "muted" {
  return s === "Active" ? "success" : s === "Pending" ? "warning" : s === "Rejected" ? "destructive" : "muted";
}
