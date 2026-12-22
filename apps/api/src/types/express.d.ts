import type { Logger, SessionUser } from "@attendiq/shared";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      log: Logger;
      user?: SessionUser;
    }
  }
}

export {};
