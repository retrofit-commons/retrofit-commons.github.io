import type { Entry, Row } from "./derive.ts"
import type { Link, Phrase } from "./fits.ts"

interface Column {
  id: string
  label: string
  /** Whether rows can be narrowed to one of the column's values. */
  filter: boolean
}

export interface Cell {
  /** What the column sorts and filters by; a row may be filed under several. */
  values: string[]
  /** Text and links in reading order, where the cell shows more than its values. */
  shown?: Phrase
  /** Links listed one under another. */
  listed?: Link[]
}

/** A table as data: each row holds one cell for each column, in order. */
export interface Table {
  columns: Column[]
  rows: Cell[][]
  /** What each row is about, in the order of the rows, for asking that it be changed. */
  records: { name: string; path: string; files: readonly string[] }[]
}

const words = (parts: Phrase): string => parts.map((part) => (typeof part === "string" ? part : part.text)).join("")

interface Definition<T> extends Column {
  cell: (row: T) => Cell
}

const text = (value: string): Cell => ({ values: [value] })
const linked = (link: Readonly<Link>): Cell => ({ values: [link.text], shown: [link] })
const listed = (links: readonly Link[]): Cell => ({ values: links.map((link) => link.text), listed: [...links] })
const phrased = (parts: Phrase): Cell => ({ values: [words(parts)], shown: parts })

/** Leaves out the columns that no row fills. */
function table<T extends Pick<Row, "record" | "files">>(rows: readonly T[], definitions: readonly Definition<T>[]): Table {
  const cells = rows.map((row) => definitions.map((definition) => definition.cell(row)))
  const filled = definitions.map((_, index) => cells.some((row) => (row[index]?.values.join("") ?? "") !== ""))

  return {
    columns: definitions.filter((_, index) => filled[index] === true).map(({ id, label, filter }) => ({ id, label, filter })),
    rows: cells.map((row) => row.filter((_, index) => filled[index] === true)),
    records: rows.map(({ record, files }) => ({ name: record.text, path: record.link, files })),
  }
}

function attributes<T extends Pick<Row, "says">>(rows: readonly T[]): Definition<T>[] {
  return [...new Set(rows.flatMap((row) => Object.keys(row.says)))].sort().map((name) => ({ id: name.toLowerCase(), label: name, filter: true, cell: (row) => text(row.says[name] ?? "") }))
}

/** What a record's page lists under one heading. */
export function recordTable(rows: readonly Row[]): Table {
  return table(rows, [
    { id: "record", label: "Record", filter: false, cell: (row) => linked(row.record) },
    { id: "involves", label: "With", filter: true, cell: (row) => listed(row.involves) },
    { id: "fits", label: "Fits", filter: true, cell: (row) => phrased(row.fits) },
    ...attributes<Row>(rows),
    { id: "unstated", label: "Not stated", filter: true, cell: (row) => text(row.notStated.join(", ")) },
  ])
}

/** Every record of one type. */
export function listingTable(entries: readonly Entry[]): Table {
  return table(entries, [
    { id: "record", label: "Record", filter: false, cell: (row) => linked(row.record) },
    { id: "type", label: "Type", filter: true, cell: (row) => text(row.type) },
    { id: "group", label: "Maker", filter: true, cell: (row) => text(row.group) },
    { id: "involves", label: "About", filter: true, cell: (row) => listed(row.involves) },
    { id: "fits", label: "Fits", filter: true, cell: (row) => phrased(row.fits) },
    ...attributes<Entry>(entries),
  ])
}
