import type { KnipConfig } from "knip"

const config: KnipConfig = {
  project: ["**/*.{ts,tsx}"],
  // Loaded by name, as the release preset, so no import refers to it.
  ignoreDependencies: ["conventional-changelog-conventionalcommits"],
}

export default config
