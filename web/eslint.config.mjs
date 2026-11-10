import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Security guard (docs/SECURITY_REQUIREMENTS.md §3, §6):
    // the privileged Supabase admin/service-role client may only be used by the
    // background worker — never by pages, components or request-path server code.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/db/admin", "**/db/admin.*", "**/supabase/admin", "**/service-role*"],
              message: "The Supabase admin (service-role) client is only allowed in worker/. Use the user-scoped client.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[object.object.name='process'][object.property.name='env'][property.name=/^NEXT_PUBLIC_.*(SECRET|SERVICE_ROLE|PRIVATE|API_KEY).*/]",
          message: "Secrets must never be exposed via NEXT_PUBLIC_ environment variables.",
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "coverage/**"]),
]);

export default eslintConfig;
