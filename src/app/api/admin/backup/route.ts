import { authorize } from "@/lib/api";
import { backupChunks } from "@/lib/backup";

export const maxDuration = 60;

/** Everything in the database as one JSON file. Super admins only. POST, so a link or prefetch can't trigger it. */
export async function POST() {
  const { staff, denied } = await authorize("manage", "backup");
  if (denied) return denied;

  const chunks = backupChunks(staff.name);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await chunks.next();
        if (done) controller.close();
        else controller.enqueue(encoder.encode(value));
      } catch (e) {
        console.error("[backup] failed:", e);
        controller.error(e);
      }
    },
    async cancel() {
      await chunks.return(undefined);
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
