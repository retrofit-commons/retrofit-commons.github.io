type ReleaseLevel = "minor" | "patch"

interface CommitType {
  readonly type: string
  readonly release: ReleaseLevel
  /** Heading of the section that lists this type in the release notes. */
  readonly title: string
}

/** The commit types this repository accepts and what each releases when a commit changes content; one that changes none releases nothing. commitlint and semantic-release both read this list. Its order is the order of the sections in the notes. */
export const commitTypes: readonly CommitType[] = [
  { type: "feat", release: "minor", title: "Features" },
  { type: "fix", release: "patch", title: "Fixes" },
  { type: "perf", release: "patch", title: "Performance" },
  { type: "docs", release: "patch", title: "Guides and documentation" },
  { type: "revert", release: "patch", title: "Reverts" },
  { type: "refactor", release: "patch", title: "Refactoring" },
  { type: "style", release: "patch", title: "Style" },
  { type: "test", release: "patch", title: "Tests" },
  { type: "build", release: "patch", title: "Build" },
  { type: "ci", release: "patch", title: "Continuous integration" },
  { type: "chore", release: "patch", title: "Chores" },
]
