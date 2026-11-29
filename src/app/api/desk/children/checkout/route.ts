import prisma from "@/lib/prisma";
import { authorize, fail, json, parseBody, serverError } from "@/lib/api";
import { deskMoment } from "@/lib/desk";
import { childrenDeskOpen, lagosParts } from "@/lib/attendance-rules";
import { deskChildMarkSchema, deskUndoSchema } from "@/lib/validation";

// Children's check-out (collected by a parent or guardian). Same rule as check-in: Sundays only,
// any time of day. The child must have been checked in that day.

export async function POST(req: Request) {
  const { staff, denied } = await authorize("handle", "deskChildren");
  if (denied) return denied;
  const body = await parseBody(req, deskChildMarkSchema);
  if (body.error) return body.error;
  const moment = deskMoment(body.data.markedAt);
  if ("error" in moment) return fail(422, moment.error);
  if (!childrenDeskOpen(moment.at).open) return fail(403, "Children can only be checked out on Sundays.", { code: "not-sunday" });

  const where = { childId_date: { childId: body.data.childId, date: moment.dateKey } };
  try {
    const record = await prisma.childAttendance.findUnique({ where });
    if (!record) return fail(409, "This child wasn't checked in today, so they can't be checked out.");
    if (record.checkedOutAt) return json({ success: true, data: record, alreadyMarked: true });
    // An offline check-out carries the device's clock, which can be a little behind the server's
    // check-in time; never record leaving before arriving.
    const checkedOutAt = moment.at < record.markedAt ? record.markedAt : moment.at;
    const updated = await prisma.childAttendance.update({
      where: { id: record.id },
      data: { checkedOutAt, checkedOutBy: staff.name },
    });
    return json({ success: true, data: updated });
  } catch (e) {
    return serverError("check child out", e);
  }
}

/** Undo a mistaken check-out (the child is back to "in church"), same day only. */
export async function DELETE(req: Request) {
  const { denied } = await authorize("handle", "deskChildren");
  if (denied) return denied;
  const body = await parseBody(req, deskUndoSchema);
  if (body.error) return body.error;
  if (body.data.date !== lagosParts().dateKey) return fail(403, "Only today's check-outs can be undone.");
  await prisma.childAttendance.updateMany({
    where: { childId: body.data.id, date: body.data.date },
    data: { checkedOutAt: null, checkedOutBy: null },
  });
  return json({ success: true });
}
