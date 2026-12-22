import { Router } from "express";
import { sendSuccess } from "../lib/response";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  return sendSuccess(res, "API is alive");
});
