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
  /** The files behind each row, in the order of the rows. Null stands for the file named after the row's own address, which most rows have, so that the page does not carry it. */
  files: (readonly string[] | null)[]
}

/** The file a record at `path` is in when it has one to itself. */
const ownFile = (path: string): string => `data${path}.json`

/** What one row is about, for asking that it be changed. The first cell of every row names its record and links to it. */
export function rowRecord({ rows, files }: Readonly<Table>, index: number): { name: string; path: string; files: readonly string[] } | undefined {
  const [cell] = rows[index] ?? []
  const [link] = cell?.shown ?? []
  if (link === undefined || typeof link === "string") return undefined

  return { name: link.text, path: link.link, files: files[index] ?? [ownFile(link.link)] }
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
    files: rows.map(({ record, files }) => (files.length === 1 && files[0] === ownFile(record.link) ? null : files)),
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
  // A column saying the same of every record tells none apart, and offers a filter with one choice.
  const typed = new Set(entries.map(({ type }) => type)).size > 1

  return table(entries, [
    { id: "record", label: "Record", filter: false, cell: (row) => linked(row.record) },
    { id: "type", label: "Type", filter: true, cell: (row) => text(typed ? row.type : "") },
    { id: "group", label: "Maker", filter: true, cell: (row) => text(row.group) },
    { id: "involves", label: "About", filter: true, cell: (row) => listed(row.involves) },
    { id: "fits", label: "Fits", filter: true, cell: (row) => phrased(row.fits) },
    ...attributes<Entry>(entries),
  ])
}
