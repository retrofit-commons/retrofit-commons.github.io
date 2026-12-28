import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import { ComparisonTables } from "./comparison-tables.tsx"

/** Only the comparisons are handed to the browser, which draws them. */
export function Compared({ page }: Readonly<{ page: Page }>): ReactNode {
  return <ComparisonTables compare={page.compare} />
}
