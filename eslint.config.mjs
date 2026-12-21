import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    ignores: ["src/app/api/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/data/db",
              message:
                "Do not import db directly in UI or Server Components. Use @/data/models/* or @/data/queries/* instead.",
            },
            {
              name: "drizzle-orm",
              message:
                "Do not import drizzle-orm directly in UI or Server Components. Use @/data/models/* or @/data/queries/* instead.",
            },
          ],
          patterns: [
            {
              group: ["@/data/db/*"],
              message:
                "Do not import db or schema directly in UI or Server Components. Use @/data/models/*, @/data/queries/*, or @/types/* instead.",
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
