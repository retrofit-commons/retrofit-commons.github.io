import { Alert, Anchor, Box, List, ListItem, Text } from "@mantine/core"
import { TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import { Cited, sourceAnchor } from "./cited.tsx"
import { FactTable } from "./fact-table.tsx"
import { Section } from "./sections.tsx"
import { HostTables } from "./host-tables.tsx"
import { LinkList } from "./link-list.tsx"
import { Phrase } from "./phrase.tsx"
import { Tables } from "./tables.tsx"

/* The parts a record's page is made of. All text in them is from contributors and is shown as text. */

/** What it is: its type, its facts and what limits it. Only what the table shows is handed to the browser. */
export function Context({ page: { id, title, type, files, facts, only, onlyFiles, sources } }: Readonly<{ page: Page }>): ReactNode {
  return <FactTable page={{ id, title, type, files, facts, only, onlyFiles, sources }} />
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
    <Section heading="Check">
      <List withPadding>
        {page.checks.map((check) => (
          <ListItem key={check}>{check}</ListItem>
        ))}
      </List>
    </Section>
  )
}

/** What is recorded about it. A host's pages work theirs out in the browser, so that they are not all carried twice over in every page. */
export function Statements({ page, list = false }: Readonly<{ page: Page; list?: boolean }>): ReactNode {
  return page.host === undefined ? <Tables tables={page.tables} /> : <HostTables host={page.host} id={page.id} headings={page.tables.map(({ heading }) => heading)} list={list} />
}

/** The most things named under one reason: a full position rules out every other thing that takes it, so a page naming them all would grow with each one recorded. */
const named = 30

/** What cannot be had with it, and why. */
export function RuledOut({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.ruledOut.length === 0 ? null : (
    <Section heading="Ruled out">
      <List withPadding>
        {page.ruledOut.map(({ why, own, things }) => (
          <ListItem key={`${String(own)} ${things[0]?.link ?? ""}`}>
            {things.slice(0, named).map(({ text, link }, index) => (
              <span key={link}>
                {index === 0 ? "" : ", "}
                <Anchor href={link} inherit>
                  {text}
                </Anchor>
              </span>
            ))}
            {things.length > named ? ` and ${String(things.length - named)} more` : null}
            {": because "}
            {own ? (things.length > 1 ? "each" : "it") : null}
            <Phrase parts={why} />
          </ListItem>
        ))}
      </List>
    </Section>
  )
}

export function Related({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.links.map(({ heading, items }) => (
    <Section key={heading} heading={heading}>
      <LinkList links={items} />
    </Section>
  ))
}

export function Sources({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.sources.length === 0 ? null : (
    <Section heading="Sources">
      <List type="ordered" withPadding>
        {page.sources.map((source, place) => (
          <ListItem key={source.url} id={sourceAnchor(place)}>
            <Cited source={source} />
          </ListItem>
        ))}
      </List>
    </Section>
  )
}
