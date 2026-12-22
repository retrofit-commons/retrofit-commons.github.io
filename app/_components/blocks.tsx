import { Alert, Anchor, Box, List, ListItem, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableTr, Text, Title } from "@mantine/core"
import { TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import type { Source } from "../../src/definitions.ts"
import type { Page } from "../../src/derive.ts"
import { recordTable } from "../../src/table.ts"
import { DataTable } from "./data-table.tsx"
import { LinkList } from "./link-list.tsx"
import { Phrase } from "./phrase.tsx"

/* The parts a record's page is made of. All text in them is from contributors and is shown as text. */

const anchor = (heading: string): string => heading.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")

function Heading({ text }: Readonly<{ text: string }>): ReactNode {
  return (
    <Title order={2} id={anchor(text)} mt="xl" mb="sm">
      {text}
    </Title>
  )
}

/** A source as its title or address, with when it was read and its archived copy. */
function Cited({ source: { url, title, retrieved, archive } }: Readonly<{ source: Source }>): ReactNode {
  return (
    <span>
      <Anchor href={url} inherit>
        {title ?? url}
      </Anchor>
      {retrieved === undefined ? "" : `, read ${retrieved}`}
      {archive === undefined ? null : (
        <>
          {" ("}
          <Anchor href={archive} inherit>
            archived
          </Anchor>
          )
        </>
      )}
    </span>
  )
}

/** What it is: its type, its facts and what limits it. */
export function Context({ page }: Readonly<{ page: Page }>): ReactNode {
  return (
    <TableScrollContainer minWidth={0} type="native" mb="md">
      <Table variant="vertical">
        <TableTbody>
          <TableTr>
            <TableTh>Type</TableTh>
            <TableTd>{page.type}</TableTd>
          </TableTr>
          {page.facts.map(({ label, value, disputed }) => (
            <TableTr key={label}>
              <TableTh>{label}</TableTh>
              <TableTd>
                {value}
                {disputed === undefined ? null : (
                  <List size="sm" withPadding>
                    {disputed.map((each) => (
                      <ListItem key={each.value}>
                        {each.value}: {each.sources.map((source) => <Cited key={source.url} source={source} />)}
                      </ListItem>
                    ))}
                  </List>
                )}
              </TableTd>
            </TableTr>
          ))}
          {page.only.length === 0 ? null : (
            <TableTr>
              <TableTh>Only</TableTh>
              <TableTd>
                <Phrase parts={page.only} />
              </TableTd>
            </TableTr>
          )}
        </TableTbody>
      </Table>
    </TableScrollContainer>
  )
}

export function Warning({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.warning === "" ? null : (
    <Alert color="yellow" title="Warning" icon={<TriangleAlert size={18} aria-hidden="true" />} my="md">
      {page.warning}
    </Alert>
  )
}

export function Notes({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.notes === "" ? null : <Text my="md">{page.notes}</Text>
}

export function Address({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.url === "" ? null : (
    <Box my="md">
      <Anchor href={page.url}>{page.url}</Anchor>
    </Box>
  )
}

export function Checks({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.checks.length === 0 ? null : (
    <>
      <Heading text="Check" />
      <List withPadding>
        {page.checks.map((check) => (
          <ListItem key={check}>{check}</ListItem>
        ))}
      </List>
    </>
  )
}

/** What is recorded about it, each table sorted and filtered on its own. */
export function Statements({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.tables.map(({ heading, rows, note }) => (
    <section key={heading}>
      <Heading text={heading} />
      {rows.length === 0 ? null : <DataTable table={recordTable(rows)} prefix={`${anchor(heading)}.`} />}
      {note === undefined ? null : <Text size="sm">{note}</Text>}
    </section>
  ))
}

/** What cannot be had with it, and why. */
export function RuledOut({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.ruledOut.length === 0 ? null : (
    <section>
      <Heading text="Ruled out" />
      <List size="sm" withPadding>
        {page.ruledOut.map(({ why, things }) => (
          <ListItem key={things.map(({ link }) => link).join(" ")}>
            {things.map(({ text, link }, index) => (
              <span key={link}>
                {index === 0 ? "" : ", "}
                <Anchor href={link} inherit>
                  {text}
                </Anchor>
              </span>
            ))}
            {": because "}
            <Phrase parts={why} />
          </ListItem>
        ))}
      </List>
    </section>
  )
}

export function Related({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.links.map(({ heading, items }) => (
    <section key={heading}>
      <Heading text={heading} />
      <LinkList links={items} />
    </section>
  ))
}

export function Sources({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.sources.length === 0 ? null : (
    <>
      <Heading text="Sources" />
      <List withPadding>
        {page.sources.map((source) => (
          <ListItem key={source.url}>
            <Cited source={source} />
          </ListItem>
        ))}
      </List>
    </>
  )
}
