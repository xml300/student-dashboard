import { Router } from "express";
import { getAllAuditLogsWithActors } from "@attendiq/db";
import { sendSuccess } from "@/lib/response";
import { getValidated, validate } from "@/middleware/validate";
import { auditLogsQuerySchema } from "./auditLogs.schemas";

export const adminAuditLogsRouter = Router();

adminAuditLogsRouter.get(
  "/",
  validate(auditLogsQuerySchema),
  async (req, res) => {
    const {
      query: { limit },
    } = getValidated(req, auditLogsQuerySchema);

    const logs = await getAllAuditLogsWithActors(limit);
    return sendSuccess(res, logs);
  }
);
