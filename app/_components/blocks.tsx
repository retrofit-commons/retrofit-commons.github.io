import type { ReactNode } from "react"
import type { Source } from "../../src/definitions.ts"
import type { Page } from "../../src/derive.ts"
import { recordTable } from "../../src/table.ts"
import { DataTable } from "./data-table.tsx"
import { Phrase } from "./phrase.tsx"

/* The parts a record's page is made of. All text in them is from contributors and is shown as text. */

const anchor = (heading: string): string => heading.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")

function Heading({ text }: Readonly<{ text: string }>): ReactNode {
  return <h2 id={anchor(text)}>{text}</h2>
}

/** A source as its title or address, with when it was read and its archived copy. */
function Cited({ source: { url, title, retrieved, archive } }: Readonly<{ source: Source }>): ReactNode {
  return (
    <span>
      <a href={url}>{title ?? url}</a>
      {retrieved === undefined ? "" : `, read ${retrieved}`}
      {archive === undefined ? null : (
        <>
          {" ("}
          <a href={archive}>archived</a>)
        </>
      )}
    </span>
  )
}

/** What it is: its type, its facts and what limits it. */
export function Context({ page }: Readonly<{ page: Page }>): ReactNode {
  return (
    <div className="context">
      <table>
        <tbody>
          <tr>
            <th>Type</th>
            <td>{page.type}</td>
          </tr>
          {page.facts.map(({ label, value, disputed }) => (
            <tr key={label}>
              <th>{label}</th>
              <td>
                {value}
                {disputed === undefined ? null : (
                  <ul>
                    {disputed.map((each) => (
                      <li key={each.value}>
                        {each.value}: {each.sources.map((source) => <Cited key={source.url} source={source} />)}
                      </li>
                    ))}
                  </ul>
                )}
              </td>
            </tr>
          ))}
          {page.only.length === 0 ? null : (
            <tr>
              <th>Only</th>
              <td>
                <Phrase parts={page.only} />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export function Warning({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.warning === "" ? null : (
    <p className="alert">
      <strong>Warning: </strong>
      {page.warning}
    </p>
  )
}

export function Notes({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.notes === "" ? null : <p>{page.notes}</p>
}

export function Address({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.url === "" ? null : (
    <p>
      <a href={page.url}>{page.url}</a>
    </p>
  )
}

export function Checks({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.checks.length === 0 ? null : (
    <>
      <Heading text="Check" />
      <ul>
        {page.checks.map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
    </>
  )
}

/** What is recorded about it, each table sorted and filtered on its own. */
export function Statements({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.tables.map(({ heading, rows }) => (
    <section key={heading}>
      <Heading text={heading} />
      <DataTable table={recordTable(rows)} prefix={`${anchor(heading)}.`} />
    </section>
  ))
}

/** What cannot be had with it, and why. */
export function RuledOut({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.ruledOut.length === 0 ? null : (
    <section>
      <Heading text="Ruled out" />
      <ul>
        {page.ruledOut.map(({ why, things }) => (
          <li key={things.map(({ link }) => link).join(" ")}>
            {things.map(({ text, link }, index) => (
              <span key={link}>
                {index === 0 ? "" : ", "}
                <a href={link}>{text}</a>
              </span>
            ))}
            {": because "}
            <Phrase parts={why} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Related({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.links.map(({ heading, items }) => (
    <section key={heading}>
      <Heading text={heading} />
      <ul>
        {items.map(({ text, link }) => (
          <li key={link}>
            <a href={link}>{text}</a>
          </li>
        ))}
      </ul>
    </section>
  ))
}

export function Sources({ page }: Readonly<{ page: Page }>): ReactNode {
  return page.sources.length === 0 ? null : (
    <>
      <Heading text="Sources" />
      <ul>
        {page.sources.map((source) => (
          <li key={source.url}>
            <Cited source={source} />
          </li>
        ))}
      </ul>
    </>
  )
}
