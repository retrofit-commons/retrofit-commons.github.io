import type { Options } from "semantic-release"
import { commitTypes } from "./commit-types.ts"

const preset = "conventionalcommits"

// What the site publishes is content, much of it Markdown, which the plugin would otherwise drop. A commit that changes none of the user-facing files releases nothing, whatever its type.
const userFacing = {
  include: ["data/**", "systems/**", "hardware/**", "software/**", "public/**", "app/**", "src/**", "*.md"],
  exclude: ["commit-types.ts", "knip.config.ts", "turbo.json", "src/**/*.test.ts", "src/test-support.ts", "src/check.ts"],
}

const config: Options = {
  branches: ["main"],
  plugins: [
    [
      "semantic-release-user-facing",
      {
        preset,
        userFacing,
        // A matching custom rule replaces the defaults, so breaking changes need their own.
        releaseRules: [{ breaking: true, release: "major" }, ...commitTypes.map(({ type, release }) => ({ type, release }))],
      },
    ],
    ["semantic-release-user-facing/notes", { preset, userFacing, presetConfig: { types: commitTypes.map(({ type, title }) => ({ type, section: title })) } }],
    ["@semantic-release/github", { successCommentCondition: false, failCommentCondition: false }],
  ],
}

export default config
