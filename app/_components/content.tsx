import { Anchor, Box, Code, Flex, List, ListItem, Text, Title } from "@mantine/core"
import { Pencil } from "lucide-react"
import type { ReactNode } from "react"
import { wrapped } from "../_theme/elements.css.ts"
import { entries, recordPage, site, type Content, type Written } from "../../src/site.ts"
import { pagesIn } from "../../src/written.ts"
import { listingTable } from "../../src/table.ts"
import { Context } from "./blocks.tsx"
import { DataTable } from "./data-table.tsx"
import { LinkList } from "./link-list.tsx"
import type { OutlineHeading } from "./heading.tsx"
import { markdown } from "./markdown.tsx"
import { Outline } from "./outline.tsx"
import { Sections } from "./sections.tsx"
import { guideParts, tableHeadings, Parts, recordParts } from "./records.tsx"
import { about, additionUrl, correctionUrl, directoryUrl, fitmentUrl, folderUrl, issueUrl, partUrl, repository } from "../../src/github.ts"
import type { Page } from "../../src/derive.ts"
import type { Node } from "../../src/model.ts"
import { Contribute, fileActions, type Action } from "./contribute.tsx"

function EditLink({ written }: Readonly<{ written: Written }>): ReactNode {
  return (
    <Box mt="xl" data-pagefind-ignore>
      <Anchor href={`${repository}/edit/main/${written.file}`} size="sm" display="inline-flex" style={{ alignItems: "center" }}>
        <Pencil size={14} aria-hidden="true" />
        &nbsp;Edit this page
      </Anchor>
    </Box>
  )
}

/** One more of what the page is of: another item of its kind and maker, or another of an organisation's. */
function similar(page: Page): Action[] {
  const node = site().model.nodes.get(page.id)
  const path = `/${page.id}`
  if (page.recordType === "organisation") return [{ label: "Add a part by this maker", href: partUrl(path, { manufacturer: page.title }), icon: "add" }]
  if (page.recordType !== "item" || node?.kind === undefined) return []
  const maker = typeof node.data.maker === "string" ? site().model.nodes.get(node.data.maker)?.name : undefined

  return [{ label: "Add a similar item", href: partUrl(path, { category: node.kind.slice("kinds/".length), ...(maker === undefined ? {} : { manufacturer: maker }) }), icon: "add" }]
}

/** What can be done about a record: ask for a correction or an addition, and see where it is kept. */
function recordActions(page: Page): Action[] {
  const path = `/${page.id}`
  const [first] = page.files

  return [
    { label: "Suggest a correction", href: correctionUrl(page.title, path, page.files), icon: "correct" },
    { label: "Add information", href: additionUrl(page.title, path, page.files), icon: "add" },
    ...(page.recordType === "item" ? [{ label: "Report a fitment", href: issueUrl("report-a-fitment", `Fitment: ${page.title}`, { [page.host === page.id ? "host" : "part"]: page.title }), icon: "add" } satisfies Action] : []),
    ...similar(page),
    ...fileActions(page.files),
    ...(first === undefined ? [] : [{ label: "Browse folder", href: folderUrl(first), icon: "folder" } satisfies Action]),
  ]
}

/** For each list of records, how one more is offered and the folder its files go in. */
const additions: Readonly<Record<Node["type"], Readonly<{ label: string; href: (path: string) => string; directory: string }> | undefined>> = {
  item: { label: "Add an item", href: (path) => partUrl(path), directory: "data/items" },
  claim: { label: "Report a fitment", href: fitmentUrl, directory: "data/items" },
  issue: { label: "Add an issue", href: (path) => additionUrl("new issue", path, []), directory: "data/items" },
  resource: { label: "Add a resource", href: (path) => additionUrl("new resource", path, []), directory: "data/resources" },
  organisation: { label: "Add an organisation", href: (path) => additionUrl("new organisation", path, []), directory: "data/organisations" },
  note: undefined,
  dimension: undefined,
  configuration: undefined,
}

function listActions(records: Node["type"], path: string): Action[] {
  const found = additions[records]

  return found === undefined
    ? []
    : [
        { label: found.label, href: found.href(path), icon: "add" },
        { label: "Browse folder", href: directoryUrl(found.directory), icon: "folder" },
      ]
}

/** A page's content beside the outline of its hand-written text. Text is held to a readable width; tables take what there is. */
function Frame({ children, outline = [], wide = false, searched = true }: Readonly<{ children: ReactNode; outline?: readonly OutlineHeading[]; wide?: boolean; searched?: boolean }>): ReactNode {
  return (
    <Flex gap="xl" align="flex-start">
      <Box component="article" flex={1} miw={0} maw={wide ? undefined : "60rem"} data-pagefind-body={searched ? true : undefined}>
        {children}
      </Box>
      {outline.length < 2 ? null : <Outline headings={outline} />}
    </Flex>
  )
}

/** A guide: what it applies to, its own text, then what else is recorded about it. */
function Guide({ id, written, path }: Readonly<{ id: string; written: Written; path: string }>): ReactNode {
  const page = recordPage(id)

  const { body, headings } = markdown({ source: written.markdown, path })
  const sections = tableHeadings(guideParts, page)

  return (
    <Frame outline={headings} wide={page.tables.length > 0}>
      <Contribute actions={recordActions(page)} />
      <Context page={page} />
      {body}
      <Sections sections={sections}>
        <Parts parts={guideParts} page={page} />
      </Sections>
      <EditLink written={written} />
    </Frame>
  )
}

function PageList({ section }: Readonly<{ section: string }>): ReactNode {
  const pages = pagesIn(process.cwd(), section)

  return pages.length === 0 ? <Text>No pages yet.</Text> : <LinkList links={pages} />
}

export function PageContent({ content, path, title }: Readonly<{ content: Content; path: string; title: string }>): ReactNode {
  if (content.type === "record") {
    const page = recordPage(content.id)

    const parts = recordParts(page)

    return (
      <Frame wide={page.tables.length > 0}>
        <Title order={1} mb="md">
          {title}
        </Title>
        <Contribute actions={recordActions(page)} />
        <Sections sections={tableHeadings(parts, page)}>
          <Parts parts={parts} page={page} />
        </Sections>
      </Frame>
    )
  }
  if (content.type === "guide") return <Guide id={content.id} written={content.written} path={path} />
  if (content.type === "licences") {
    return (
      <Frame searched={false} outline={content.texts.map(({ name }) => ({ id: name.toLowerCase(), value: name }))}>
        <Title order={1} mb="md">
          {title}
        </Title>
        <Text>
          Which licence covers what is set out in the <Anchor href="/#licences">licence summary on the home page</Anchor>.
        </Text>
        {/* The outline beside the text is left out on a narrow screen. */}
        <List hiddenFrom="lg" mt="md" withPadding>
          {content.texts.map(({ name }) => (
            <ListItem key={name}>
              <Anchor href={`#${name.toLowerCase()}`}>{name}</Anchor>
            </ListItem>
          ))}
        </List>
        {content.texts.map(({ name, text }) => (
          <section key={name}>
            <Title order={2} id={name.toLowerCase()} mt="xl" mb="sm">
              {name}
            </Title>
            <Code block className={wrapped}>
              {text}
            </Code>
          </section>
        ))}
      </Frame>
    )
  }
  const { written, records, section } = content

  const { body, headings } = markdown({ source: written.markdown, path })

  return (
    // A list of records is left out of search, which finds each record on its own page.
    <Frame outline={records === undefined ? headings : []} wide={records !== undefined} searched={records === undefined}>
      {body}
      {section === undefined ? null : <PageList section={section} />}
      {records === undefined ? <Contribute actions={[{ label: "Suggest a correction", href: issueUrl("correct-or-add", `Correction: ${title}`, about(path, [written.file])), icon: "correct" }]} /> : <Contribute actions={listActions(records, path)} />}
      {records === undefined ? null : <DataTable table={listingTable(entries(records))} />}
      <EditLink written={written} />
    </Frame>
  )
}
