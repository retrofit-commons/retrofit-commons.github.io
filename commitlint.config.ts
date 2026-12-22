import { RuleConfigSeverity, type UserConfig } from "@commitlint/types"
import { commitTypes } from "./commit-types.ts"

const config: UserConfig = {
  extends: ["@commitlint/config-conventional"],
  // Dependabot writes long release-note lines into its bodies.
  ignores: [(message: string): boolean => message.includes("Signed-off-by: dependabot[bot]")],
  rules: {
    "type-enum": [RuleConfigSeverity.Error, "always", commitTypes.map(({ type }) => type)],
  },
}

export default config
