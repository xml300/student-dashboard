export function resolveModulesConfig(): Record<string, boolean>;
export function generateWebRegistry(): {
  outFile: string;
  enabledKeys: string[];
};
