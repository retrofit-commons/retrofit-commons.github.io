import { Anchor, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableThead, TableTr, Text, VisuallyHidden } from "@mantine/core"
import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import { correctionUrl } from "../../src/github.ts"
import { RowActions } from "./contribute.tsx"
import { Section } from "./sections.tsx"

/** A page's thing beside its siblings, showing only what differs. */
export function Compared({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.compare.map(({ heading, columns, rows, more, moreColumns }) => (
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
              {rows.map(({ record, files, current, values }) => (
                <TableTr key={record.link}>
                  <TableTd>
                    {current ? (
                      <Text size="sm" fw={700} aria-current="page">
                        {record.text}
                      </Text>
                    ) : (
                      <Anchor href={record.link} inherit>
                        {record.text}
                      </Anchor>
                    )}
                  </TableTd>
                  {values.map((value, index) => (
                    <TableTd key={columns[index]}>{value}</TableTd>
                  ))}
                  <TableTd>
                    <RowActions name={record.text} correction={correctionUrl(record.text, record.link, files, values.map((value, index) => `${columns[index] ?? ""}: ${value}`).join("\n"))} file={files[0]} />
                  </TableTd>
                </TableTr>
              ))}
            </TableTbody>
          </Table>
        </TableScrollContainer>
      )}
      {more === 0 ? null : <Text size="sm">{more} more not shown.</Text>}
      {moreColumns === 0 ? null : <Text size="sm">{moreColumns} more facts differ, each on its own page.</Text>}
    </Section>
  ))
}
