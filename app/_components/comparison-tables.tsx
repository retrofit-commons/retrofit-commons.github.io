"use client"

import { Anchor, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableThead, TableTr, Text, VisuallyHidden } from "@mantine/core"
import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import { RowActions } from "./row-actions.tsx"
import { Section } from "./sections.tsx"

/** More characters than this wrap to a tall narrow column. */
const longValue = 80

/** A page's thing beside its siblings, showing only what differs. */
export function ComparisonTables({ compare }: Readonly<{ compare: Page["compare"] }>): ReactNode {
  return compare.map(({ heading, columns, rows, more, moreColumns }) => (
    <Section key={heading} heading={heading} searched={false}>
      {columns.length === 0 ? (
        <Text size="sm">Nothing recorded differs.</Text>
      ) : (
        <TableScrollContainer minWidth={0} type="native">
          <Table fz="sm">
            <TableThead>
              <TableTr>
                <TableTh>Record</TableTh>
                {columns.map((column) => (
                  <TableTh key={column}>{column}</TableTh>
                ))}
                {/* Positioned, so that the hidden text stays inside the scrolling table and does not widen the page. */}
                <TableTh pos="relative">
                  <VisuallyHidden>Improve</VisuallyHidden>
                </TableTh>
              </TableTr>
            </TableThead>
            <TableTbody>
              {rows.map(({ record, name, files, current, values }) => (
                <TableTr key={record.link}>
                  <TableTd>
                    {current ? (
                      <Text size="sm" fw={700} aria-current="page">
                        {name}
                      </Text>
                    ) : (
                      <Anchor href={record.link} inherit>
                        {name}
                      </Anchor>
                    )}
                  </TableTd>
                  {values.map((value, index) => (
                    // A long value keeps a readable width, and the table scrolls.
                    <TableTd key={columns[index]} miw={value.length > longValue ? "18rem" : undefined}>{value}</TableTd>
                  ))}
                  <TableTd>
                    <RowActions name={record.text} path={record.link} files={files} says={values.map((value, index) => `${columns[index] ?? ""}: ${value}`).join("\n")} />
                  </TableTd>
                </TableTr>
              ))}
            </TableTbody>
          </Table>
        </TableScrollContainer>
      )}
      {more === 0 ? null : <Text size="sm" mt="xs">{more} more not shown.</Text>}
      {moreColumns === 0 ? null : <Text size="sm" mt="xs">{moreColumns} more facts differ, each on its own page.</Text>}
    </Section>
  ))
}
