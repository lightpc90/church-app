import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

// The short link printed on the check-in QR posters. Kept short so the QR code stays small and
// easy for any phone camera to read. Signed-out workers sign in first and come straight back.
export const dynamic = "force-dynamic";

export default async function Page() {
  const { userId } = await auth();
  redirect(userId ? "/workers/attendance" : "/workers/login?next=attendance");
}
