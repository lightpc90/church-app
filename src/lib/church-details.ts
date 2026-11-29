import "server-only";
import { unstable_cache } from "next/cache";
import prisma from "./prisma";
import { DEFAULT_CHURCH_DETAILS, type ChurchDetailsData, type FundKey } from "./church-details-data";

export const CHURCH_DETAILS_TAG = "church-details";

/** Saved details, or null if nobody has saved them yet. Not cached: for the dashboard. */
export async function loadSavedChurchDetails(): Promise<ChurchDetailsData | null> {
  const row = await prisma.churchDetails.findUnique({ where: { key: "default" } });
  if (!row) return null;
  return {
    address: row.address,
    phones: row.phones,
    email: row.email,
    bankAccounts: row.bankAccounts.map((a) => ({ ...a, fund: a.fund as FundKey })),
  };
}

/**
 * The church's contact details and bank accounts for public pages. Cached across requests and
 * refreshed the moment an admin saves (revalidateTag). Falls back to the built-in defaults if
 * nothing is saved yet or the database can't be reached.
 */
export const getChurchDetails = unstable_cache(
  async (): Promise<ChurchDetailsData> => {
    try {
      return (await loadSavedChurchDetails()) ?? DEFAULT_CHURCH_DETAILS;
    } catch (e) {
      console.error("[church-details] load failed, using defaults:", e);
      return DEFAULT_CHURCH_DETAILS;
    }
  },
  ["church-details"],
  { tags: [CHURCH_DETAILS_TAG], revalidate: 3600 }
);
