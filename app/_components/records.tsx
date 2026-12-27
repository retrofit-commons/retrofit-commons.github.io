import { Fragment, type ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import type { Node } from "../../src/model.ts"
import { Compared } from "./compared.tsx"
import { Address, Checks, Context, Notes, Related, RuledOut, Sources, Statements, Warning } from "./blocks.tsx"
import { anchor, type OutlineHeading } from "./heading.tsx"
import { SectionList } from "./sections.tsx"

type Props = Readonly<{ page: Page }>
type Part = (props: Props & Readonly<{ list?: boolean }>) => ReactNode

/** The section headings each part draws, for the parts that draw any. */
const drawn: ReadonlyMap<Part, (page: Page) => readonly string[]> = new Map<Part, (page: Page) => readonly string[]>([
  [Checks, (page) => (page.checks.length === 0 ? [] : ["Check"])],
  [Statements, (page) => page.tables.map(({ heading }) => heading)],
  [RuledOut, (page) => (page.ruledOut.length === 0 ? [] : ["Ruled out"])],
  [Related, (page) => page.links.map(({ heading }) => heading)],
  [Compared, (page) => page.compare.map(({ heading }) => heading)],
  [Sources, (page) => (page.sources.length === 0 ? [] : ["Sources"])],
])

/* The parts for each type, holding what that type can carry, in the order shown. */

const item: readonly Part[] = [Context, Notes, Statements, Compared, RuledOut, Related, Sources]
const claim: readonly Part[] = [Context, Notes, Related, Compared, Sources]
const resource: readonly Part[] = [Context, Notes, Address, Related, Compared, Sources]

const records: Readonly<Record<Node["type"], readonly Part[]>> = {
  item,
  claim,
  issue: [Context, Warning, Notes, Checks, Related, Compared, Sources],
  resource,
  organisation: [Context, Notes, Address, Statements, Related, Compared, Sources],
  // Something research did not settle.
  note: claim,
  // A dimension value of an item, such as one of its bodies.
  dimension: item,
  // One combination an item was made in.
  configuration: item,
}

/** What follows a guide's own text. */
export const guideParts: readonly Part[] = [Warning, Notes, Address, Checks, Statements, Related, Sources]

export const recordParts = (page: Page): readonly Part[] => records[page.recordType]

/** The parts whose sections are tables, which are the ones shown as tabs. */
const tabled: ReadonlySet<Part> = new Set<Part>([Statements, Compared])

/** The headings that the tables among `parts` draw for `page`, so that their tabs are in the page as built. */
export function tableHeadings(parts: readonly Part[], page: Page): OutlineHeading[] {
  return partHeadings(parts.filter((part) => tabled.has(part)), page)
}

/** The headings that `parts` draw for `page`. */
function partHeadings(parts: readonly Part[], page: Page): OutlineHeading[] {
  return parts.flatMap((part) => drawn.get(part)?.(page) ?? []).map((value) => ({ id: anchor(value), value }))
}

export function Parts({ parts, page }: Readonly<{ parts: readonly Part[]; page: Page }>): ReactNode {
  // The list for a page is fixed, so a place in it names a part.
  const first = parts.find((part) => tableHeadings([part], page).length > 0)
  // A host's tables come with its pickers, which stay above the tabs, so they place the list themselves.
  const theirs = first === Statements && page.host !== undefined

  return parts.map((Body, place) => (
    <Fragment key={String(place)}>
      {Body === first && !theirs ? <SectionList /> : null}
      <Body page={page} list={Body === first && theirs} />
    </Fragment>
  ))
}
