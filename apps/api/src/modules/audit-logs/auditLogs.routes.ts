import { Router } from "express";
import { getAllAuditLogsWithActors } from "@attendiq/db";
import { sendSuccess } from "../../core/response";

export const adminAuditLogsRouter = Router();

adminAuditLogsRouter.get("/", async (req, res) => {
  const limitParam = req.query.limit ? String(req.query.limit) : undefined;
  const parsed = limitParam ? Number.parseInt(limitParam, 10) : 250;
  const limit =
    Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 500) : 250;

  const logs = await getAllAuditLogsWithActors(limit);
  return sendSuccess(res, logs);
});
