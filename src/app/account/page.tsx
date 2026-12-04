import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getStaff } from "@/lib/auth";

// "My account" in the public navbar: dashboard for staff, otherwise the workers' portal.
export const metadata = { title: "My account", robots: { index: false } };

export default async function Page() {
  const { userId } = await auth();
  if (!userId) redirect("/workers/login?next=account");
  const staff = await getStaff();
  redirect(staff.status === "ok" ? "/admin" : "/workers");
}
