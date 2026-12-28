"use client"

import { List, ListItem, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableTr } from "@mantine/core"
import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import { Referred } from "./cited.tsx"
import { Phrase } from "./phrase.tsx"
import { RowActions } from "./row-actions.tsx"

/* Drawn from a page's data in the browser's half as well, so that the page carries that data once rather than every element built from it. */

/** What the table shows of a page. */
export type Shown = Pick<Page, "id" | "title" | "type" | "files" | "facts" | "only" | "onlyFiles" | "sources">

/** The cell that asks for one fact to be changed. */
function Fact({ page, label, value, files }: Readonly<{ page: Shown; label: string; value: string; files: readonly string[] }>): ReactNode {
  const name = `${label} of ${page.title}`

  return (
    <TableTd w={1}>
      <RowActions name={name} path={`/${page.id}`} files={files} says={`${label}: ${value}`} />
    </TableTd>
  )
}

/** What it is: its type, its facts and what limits it. */
export function FactTable({ page }: Readonly<{ page: Shown }>): ReactNode {
  return (
    <TableScrollContainer minWidth={0} type="native" mb="md">
      <Table variant="vertical">
        <TableTbody>
          <TableTr>
            <TableTh>Type</TableTh>
            <TableTd>{page.type}</TableTd>
            <Fact page={page} label="Type" value={page.type} files={page.files} />
          </TableTr>
          {page.facts.map(({ label, value, files, disputed }) => (
            <TableTr key={label}>
              <TableTh>{label}</TableTh>
              <TableTd>
                {value}
                {disputed === undefined ? null : (
                  <List size="sm" withPadding>
                    {disputed.map((each) => (
                      <ListItem key={each.value}>
                        {each.value}
                        {each.sources.map((source) => <Referred key={source.url} source={source} listed={page.sources} />)}
                      </ListItem>
                    ))}
                  </List>
                )}
              </TableTd>
              <Fact page={page} label={label} value={disputed === undefined ? value : disputed.map((each) => each.value).join(" or ")} files={files} />
            </TableTr>
          ))}
          {page.only.length === 0 ? null : (
            <TableTr>
              <TableTh>Only</TableTh>
              <TableTd>
                <Phrase parts={page.only} />
              </TableTd>
              <Fact page={page} label="Only" value={page.only.map((part) => (typeof part === "string" ? part : part.text)).join("")} files={page.onlyFiles} />
            </TableTr>
          )}
        </TableTbody>
      </Table>
    </TableScrollContainer>
  )
}
