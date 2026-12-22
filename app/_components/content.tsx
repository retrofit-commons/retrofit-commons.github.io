import type { ReactNode } from "react"
import { Pencil } from "lucide-react"
import { entries, recordPage, type Content, type Written } from "../../src/site.ts"
import { pagesIn } from "../../src/written.ts"
import { listingTable } from "../../src/table.ts"
import { Address, Checks, Context, Notes, Related, Sources, Statements, Warning } from "./blocks.tsx"
import { DataTable } from "./data-table.tsx"
import { Markdown } from "./markdown.tsx"
import { Outline } from "./outline.tsx"
import { RecordBody } from "./records.tsx"
import { repository } from "./shell.tsx"

function EditLink({ written }: Readonly<{ written: Written }>): ReactNode {
  return (
    <p className="edit" data-pagefind-ignore>
      <a href={`${repository}/edit/main/${written.file}`}>
        <Pencil size={14} aria-hidden="true" />
        Edit this page
      </a>
    </p>
  )
}

/** A guide: what it applies to, its own text, then what else is recorded about it. */
function Guide({ id, written, path }: Readonly<{ id: string; written: Written; path: string }>): ReactNode {
  const page = recordPage(id)

  return (
    <article data-pagefind-body>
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
    </article>
  )
}

function PageList({ section }: Readonly<{ section: string }>): ReactNode {
  const pages = pagesIn(process.cwd(), section)
  if (pages.length === 0) return <p>No pages yet.</p>

  return (
    <ul>
      {pages.map(({ text, link }) => (
        <li key={link}>
          <a href={link}>{text}</a>
        </li>
      ))}
    </ul>
  )
}

export function PageContent({ content, path, title }: Readonly<{ content: Content; path: string; title: string }>): ReactNode {
  if (content.type === "record") {
    return (
      <>
        <article data-pagefind-body>
          <h1>{title}</h1>
          <RecordBody page={recordPage(content.id)} />
        </article>
        <Outline />
      </>
    )
  }
  if (content.type === "guide") {
    return (
      <>
        <Guide id={content.id} written={content.written} path={path} />
        <Outline />
      </>
    )
  }
  if (content.type === "licences") {
    return (
      <article>
        <h1>{title}</h1>
        <p>
          Which licence covers what is set out under <a href="/#licences">Licences</a> on the home page.
        </p>
        {content.texts.map(({ name, text }) => (
          <section key={name}>
            <h2 id={name.toLowerCase()}>{name}</h2>
            <pre>{text}</pre>
          </section>
        ))}
      </article>
    )
  }
  const { written, records, section } = content

  return (
    <>
      {/* A list of records is left out of search, which finds each record on its own page. */}
      <article data-pagefind-body={records === undefined ? true : undefined}>
        <Markdown source={written.markdown} path={path} />
        {records === undefined ? null : <DataTable table={listingTable(entries(records))} />}
        {section === undefined ? null : <PageList section={section} />}
        <EditLink written={written} />
      </article>
      {records === undefined ? <Outline /> : null}
    </>
  )
}
