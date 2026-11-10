import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** End-to-end identity tests against the running app + local Supabase (see tests/integration/helpers.ts). */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.int.test.ts"],
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
