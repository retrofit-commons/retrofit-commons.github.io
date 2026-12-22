import type { ReactNode } from "react"
import { prune } from "../../src/navigation.ts"
import { latestRelease } from "../../src/release-tag.ts"
import { site } from "../../src/site.ts"
import { Frame } from "./frame.tsx"

let release: ReturnType<typeof latestRelease> | undefined

/** What every page has around its content. */
export function Shell({ path, children }: Readonly<{ path: string; children: ReactNode }>): ReactNode {
  release ??= latestRelease(process.cwd())

  return (
    <Frame path={path} navigation={prune(site().navigation, path)} release={release}>
      {children}
    </Frame>
  )
}
