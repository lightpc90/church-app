// Departments a worker can choose when registering. The church should confirm this list
// (docs/HANDOFF.md). Pure module: used on the server and in the registration form.

export const DEPARTMENTS = [
  "Minister",
  "Media/Technical",
  "Choir",
  "Ushering",
  "Sanitation",
  "Protocol",
  "Prayer",
  "Sunday School",
  "Children/Teen",
  "Holy Police/RV",
  "Evangelism",
] as const;

/** Ordination titles a worker chooses when registering. */
export const ORDINATION_TITLES = ["Pastor", "Assistant Pastor", "Deacon", "Deaconess", "Brother", "Sister"] as const;
export type OrdinationTitle = (typeof ORDINATION_TITLES)[number];

export const OTHER_DEPARTMENT = "Other";

/**
 * Older names that now belong to a merged department. Stored records keep the name they were saved
 * with; everything that groups, filters or compares departments goes through `canonicalDept`, so no
 * database migration is needed when departments are merged. Add a line here for future merges.
 */
export const DEPARTMENT_ALIASES: Record<string, readonly string[]> = {
  "Media/Technical": ["Media", "Technical / Sound", "Technical", "Sound", "Media / Technical", "Media & Technical"],
  // 2026-11-29 department list: older names fold into the new ones.
  Prayer: ["Prayer / Intercessory", "Intercessory", "Prayer Ministry"],
  "Sunday School": ["Sunday School Teachers", "Sunday School Teacher"],
  "Children/Teen": ["Children Ministry", "Teens Ministry", "Children", "Teens", "Children / Teen", "Children & Teens"],
  "Holy Police/RV": ["Security", "Holy Police", "RV", "Holy Police / RV"],
  Evangelism: ["Evangelism / Follow-up", "Follow-up", "Evangelism & Follow-up"],
};

/** The current name for a department, e.g. "media" or "Technical / Sound" → "Media/Technical". */
export function canonicalDept(name: string): string {
  const trimmed = name.trim();
  const lower = trimmed.toLowerCase();
  for (const [canon, aliases] of Object.entries(DEPARTMENT_ALIASES)) {
    if (canon.toLowerCase() === lower || aliases.some((a) => a.toLowerCase() === lower)) return canon;
  }
  return DEPARTMENTS.find((d) => d.toLowerCase() === lower) ?? trimmed;
}

/** Every stored spelling that means the same department, for database filters. */
export function deptVariants(name: string): string[] {
  const canon = canonicalDept(name);
  return [canon, ...(DEPARTMENT_ALIASES[canon] ?? [])];
}

export const sameDept = (a: string, b: string) => canonicalDept(a).toLowerCase() === canonicalDept(b).toLowerCase();

/** The standard departments, then any others in use (typed under "Other…"), without repeats. */
export function departmentOptions(inUse: readonly (string | null)[]): string[] {
  const options: string[] = [...DEPARTMENTS];
  const extras = inUse.filter((d): d is string => !!d?.trim()).sort((a, b) => a.localeCompare(b));
  for (const d of extras) if (!options.some((o) => sameDept(o, d))) options.push(canonicalDept(d));
  return options;
}
