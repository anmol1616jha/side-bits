import type { Types } from "mongoose";
import { AuditLog } from "../models/audit-log.ts";

export async function audit(
  actor: { _id: Types.ObjectId; displayName: string; email: string } | null,
  action: string,
  detail = "",
): Promise<void> {
  await AuditLog.create({
    actorId: actor?._id ?? null,
    actorName: actor ? actor.displayName || actor.email : "system",
    action,
    detail,
  });
}
