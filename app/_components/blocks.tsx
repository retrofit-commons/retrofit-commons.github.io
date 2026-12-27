import { Alert, Anchor, Box, List, ListItem, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableTr, Text } from "@mantine/core"
import { TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import type { Source } from "../../src/definitions.ts"
import type { Page } from "../../src/derive.ts"
import { correctionUrl } from "../../src/github.ts"
import { RowActions } from "./contribute.tsx"
import { Section } from "./sections.tsx"
import { HostTables } from "./host-tables.tsx"
import { LinkList } from "./link-list.tsx"
import { Phrase } from "./phrase.tsx"
import { Tables } from "./tables.tsx"

/* The parts a record's page is made of. All text in them is from contributors and is shown as text. */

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

/** The address within a page of one of its sources, by its place in the list. */
const sourceAnchor = (place: number): string => `source-${String(place + 1)}`

/** A source cited from within a page: its number in the page's list of sources, so that a long address is written once. One that is not in the list is given in full. */
function Referred({ source, listed }: Readonly<{ source: Source; listed: readonly Source[] }>): ReactNode {
  const place = listed.findIndex(({ url }) => url === source.url)

  return place === -1 ? (
    <Cited source={source} />
  ) : (
    <Anchor href={`#${sourceAnchor(place)}`} inherit>
      {` [${String(place + 1)}]`}
    </Anchor>
  )
}

/** The cell that asks for one fact to be changed. */
function Fact({ page, label, value, files }: Readonly<{ page: Page; label: string; value: string; files: readonly string[] }>): ReactNode {
  const name = `${label} of ${page.title}`

  return (
    <TableTd w={1}>
      <RowActions name={name} correction={correctionUrl(name, `/${page.id}`, files, `${label}: ${value}`)} file={files[0]} />
    </TableTd>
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
