import { exadevConfig } from "@exadev/eslint-config"
import { defineConfig } from "eslint/config"

export default defineConfig(
  { ignores: ["LICENSES/**", "schemas/upstream/**", ".next/**", "out/**", "next-env.d.ts", ".turbo/**", "**/*.timestamp-*.mjs", "pnpm-lock.yaml"] },
  { languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
  ...exadevConfig({ turbo: { exemptTasks: ["knip"] }, toolingWiring: { publish: false, root: { tools: ["knip"] } } }),
)
