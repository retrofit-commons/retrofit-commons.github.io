import type { KnipConfig } from "knip"

const config: KnipConfig = {
  entry: ["src/**/*.test.ts", "*.data.ts", "hosts/*.paths.ts"],
  project: ["**/*.ts", ".vitepress/**/*.ts"],
  // Loaded by name, as the release preset, so no import refers to it.
  ignoreDependencies: ["conventional-changelog-conventionalcommits"],
}

export default config
