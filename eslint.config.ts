import { exadevConfig } from "@exadev/eslint-config"
import { defineConfig } from "eslint/config"

export default defineConfig(
  { ignores: ["LICENSES/**", ".vitepress/cache/**", ".vitepress/.temp/**", ".vitepress/dist/**", ".turbo/**", "**/*.timestamp-*.mjs", "pnpm-lock.yaml"] },
  { languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
  ...exadevConfig({ turbo: { exemptTasks: ["knip"] }, toolingWiring: { publish: false, root: { tools: ["knip"] } } }),
  // VitePress loads the theme from a file of this name; it is an entry point, not a barrel.
  { files: [".vitepress/theme/index.ts"], rules: { "exadev/barrel-policy": "off" } },
)
