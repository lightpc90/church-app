import { z } from "zod";
import prisma from "@/lib/prisma";
import { handledHandler, itemHandlers } from "@/lib/api";

// Dashboard: mark a house fellowship join request handled, or delete it.
const handlers = itemHandlers(prisma.fellowshipJoinRequest, z.object({}), { resource: "houseFellowships" });

export const DELETE = handlers.DELETE;
export const PATCH = handledHandler(prisma.fellowshipJoinRequest, "houseFellowships");
