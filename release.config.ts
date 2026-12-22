import { fileURLToPath } from "node:url"
import type { Options } from "semantic-release"
import { commitTypes } from "./commit-types.ts"

const preset = "conventionalcommits"

// Stopgap: semantic-release resolves a plugin name with the "require" condition, and the CommonJS build of semantic-release-user-facing 1.0.1 is not accepted as a plugin. Its ESM build is, so it is named by path.
const esmPlugin = (specifier: string): string => fileURLToPath(import.meta.resolve(specifier))

// What the site publishes is content, much of it Markdown, which the plugin would otherwise drop. A commit that changes none of the user-facing files releases nothing, whatever its type.
const userFacing = {
  include: ["data/**", "hosts/**", "systems/**", "hardware/**", "software/**", "public/**", "*.md"],
  exclude: ["commit-types.ts", "knip.config.ts", "turbo.json"],
}

const config: Options = {
  branches: ["main"],
  plugins: [
    [
      esmPlugin("semantic-release-user-facing"),
      {
        preset,
        userFacing,
        // A matching custom rule replaces the defaults, so breaking changes need their own.
        releaseRules: [{ breaking: true, release: "major" }, ...commitTypes.map(({ type, release }) => ({ type, release }))],
      },
    ],
    [esmPlugin("semantic-release-user-facing/notes"), { preset, userFacing, presetConfig: { types: commitTypes.map(({ type, title }) => ({ type, section: title })) } }],
    ["@semantic-release/github", { successCommentCondition: false, failCommentCondition: false }],
  ],
}

export default config
