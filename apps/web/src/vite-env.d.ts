/// <reference types="vite/client" />
import type { ModuleFlagMap } from "@attendiq/shared";

declare global {
  const __MODULES__: Readonly<ModuleFlagMap>;
}

export {};
