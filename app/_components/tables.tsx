import { Text } from "@mantine/core"
import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import { recordTable } from "../../src/table.ts"
import { DataTable } from "./data-table.tsx"
import { anchor } from "./heading.tsx"
import { Section } from "./sections.tsx"

/** Each table under its heading, sorted and filtered on its own. */
export function Tables({ tables }: Readonly<{ tables: Page["tables"] }>): ReactNode {
  return tables.map(({ heading, rows, note }) => (
    <Section key={heading} heading={heading}>
      {rows.length === 0 ? null : <DataTable table={recordTable(rows)} prefix={`${anchor(heading)}.`} />}
      {note === undefined ? null : <Text size="sm">{note}</Text>}
    </Section>
  ))
}
