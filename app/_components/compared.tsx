import { Anchor, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableThead, TableTr, Text } from "@mantine/core"
import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import { Heading } from "./heading.tsx"

/** A page's thing beside its siblings, showing only what differs. */
export function Compared({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.compare.map(({ heading, columns, rows, more }) => (
    <section key={heading} data-pagefind-ignore>
      <Heading text={heading} />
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
              </TableTr>
            </TableThead>
            <TableTbody>
              {rows.map(({ record, current, values }) => (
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
                </TableTr>
              ))}
            </TableTbody>
          </Table>
        </TableScrollContainer>
      )}
      {more === 0 ? null : <Text size="sm">{more} more not shown.</Text>}
    </section>
  ))
}
