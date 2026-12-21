import { auth } from "@clerk/nextjs/server";
import { getStaff } from "@/lib/auth";
import OpeningAccount from "@/components/auth/OpeningAccount";

// "My account" in the public navbar: dashboard for staff, otherwise the workers' portal.
export const metadata = { title: "My account", robots: { index: false } };

export default async function Page() {
  const { userId } = await auth();
  if (!userId) return <OpeningAccount to="/workers/login?next=account" />;
  const staff = await getStaff();
  return <OpeningAccount to={staff.status === "ok" ? "/admin" : "/workers"} />;
}
