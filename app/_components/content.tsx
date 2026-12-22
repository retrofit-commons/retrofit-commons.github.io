import { Anchor, Box, Code, Flex, Text, Title } from "@mantine/core"
import { Pencil } from "lucide-react"
import type { ReactNode } from "react"
import { wrapped } from "../_theme/elements.css.ts"
import { entries, recordPage, type Content, type Written } from "../../src/site.ts"
import { pagesIn } from "../../src/written.ts"
import { listingTable } from "../../src/table.ts"
import { Address, Checks, Context, Notes, Related, Sources, Statements, Warning } from "./blocks.tsx"
import { DataTable } from "./data-table.tsx"
import { LinkList } from "./link-list.tsx"
import { Markdown } from "./markdown.tsx"
import { Outline } from "./outline.tsx"
import { RecordBody } from "./records.tsx"
import { repository } from "./repository.ts"

function EditLink({ written }: Readonly<{ written: Written }>): ReactNode {
  return (
    <Box mt="xl" data-pagefind-ignore>
      <Anchor href={`${repository}/edit/main/${written.file}`} size="sm" display="inline-flex">
        <Pencil size={14} aria-hidden="true" />
        &nbsp;Edit this page
      </Anchor>
    </Box>
  )
}

/** A page's content beside its outline. Text is held to a readable width; tables take what there is. */
function Frame({ children, outline = false, wide = false, searched = true }: Readonly<{ children: ReactNode; outline?: boolean; wide?: boolean; searched?: boolean }>): ReactNode {
  return (
    <Flex gap="xl" align="flex-start">
      <Box component="article" flex={1} miw={0} maw={wide ? undefined : "60rem"} data-pagefind-body={searched ? true : undefined}>
        {children}
      </Box>
      {outline ? <Outline /> : null}
    </Flex>
  )
}

/** A guide: what it applies to, its own text, then what else is recorded about it. */
function Guide({ id, written, path }: Readonly<{ id: string; written: Written; path: string }>): ReactNode {
  const page = recordPage(id)

  return (
    <Frame outline wide={page.tables.length > 0}>
      <Context page={page} />
      <Markdown source={written.markdown} path={path} />
      <Warning page={page} />
      <Notes page={page} />
      <Address page={page} />
      <Checks page={page} />
      <Statements page={page} />
      <Related page={page} />
      <Sources page={page} />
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

    return (
      <Frame outline wide={page.tables.length > 0}>
        <Title order={1} mb="md">
          {title}
        </Title>
        <RecordBody page={page} />
      </Frame>
    )
  }
  if (content.type === "guide") return <Guide id={content.id} written={content.written} path={path} />
  if (content.type === "licences") {
    return (
      <Frame searched={false}>
        <Title order={1} mb="md">
          {title}
        </Title>
        <Text>
          Which licence covers what is set out under <Anchor href="/#licences">Licences</Anchor> on the home page.
        </Text>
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

  return (
    // A list of records is left out of search, which finds each record on its own page.
    <Frame outline={records === undefined} wide={records !== undefined} searched={records === undefined}>
      <Markdown source={written.markdown} path={path} />
      {records === undefined ? null : <DataTable table={listingTable(entries(records))} />}
      {section === undefined ? null : <PageList section={section} />}
      <EditLink written={written} />
    </Frame>
  )
}
