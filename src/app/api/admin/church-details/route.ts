import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { authorize, fail, json, serverError } from "@/lib/api";
import { CHURCH_DETAILS_TAG, loadSavedChurchDetails } from "@/lib/church-details";
import { DEFAULT_CHURCH_DETAILS, FUND_KEYS } from "@/lib/church-details-data";

// Admins and super admins (the "churchDetails" resource) edit the church's contact details and
// bank accounts. Public pages pick up a save straight away (revalidateTag).

const required = (max: number, msg = "Required") => z.string().trim().min(1, msg).max(max);

const schema = z.object({
  address: required(300, "Enter the church address"),
  phones: z
    .array(z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number"))
    .min(1, "Add at least one phone number")
    .max(5, "At most 5 phone numbers"),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email")),
  bankAccounts: z
    .array(
      z.object({
        fund: z.enum(FUND_KEYS, "Choose what the account is for"),
        label: required(60, "e.g. Naira Account"),
        bank: required(80, "Enter the bank"),
        accountName: required(120, "Enter the account name"),
        accountNumber: z.string().trim().regex(/^\d{10}$/, "Account numbers are 10 digits"),
      })
    )
    .max(30, "At most 30 accounts"),
});

export async function GET() {
  const { denied } = await authorize("view", "churchDetails");
  if (denied) return denied;
  try {
    const saved = await loadSavedChurchDetails();
    return json({ success: true, data: saved ?? DEFAULT_CHURCH_DETAILS, saved: !!saved });
  } catch (e) {
    return serverError("fetch church details", e);
  }
}

export async function PUT(req: Request) {
  const { staff, denied } = await authorize("manage", "churchDetails");
  if (denied) return denied;
  const raw = await req.json().catch(() => undefined);
  if (raw === undefined) return fail(400, "Request body must be valid JSON");
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    // Keyed by path, e.g. "bankAccounts.2.accountNumber", so the form can mark the right field.
    const details: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) (details[issue.path.join(".") || "form"] ??= []).push(issue.message);
    return fail(422, "Validation failed", details);
  }
  const data = { ...parsed.data, updatedBy: staff.name };
  try {
    await prisma.churchDetails.upsert({ where: { key: "default" }, create: { key: "default", ...data }, update: data });
    revalidateTag(CHURCH_DETAILS_TAG, { expire: 0 });
    // Pages are prebuilt; without this the first visit after a save would still show the old
    // details (e.g. an old account number) while the page rebuilds in the background.
    revalidatePath("/", "layout");
    return json({ success: true, data: parsed.data });
  } catch (e) {
    return serverError("save church details", e);
  }
}
