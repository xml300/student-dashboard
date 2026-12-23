import type { Logger, SessionUser } from "@attendiq/shared";
import type { ValidatedData } from "@/middleware/validate";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      log: Logger;
      user?: SessionUser;
      validated?: ValidatedData;
    }
  }
}

export {};
