import { Router } from "express";
import { sendSuccess } from "../../core/response";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  return sendSuccess(res, "API is alive");
});
