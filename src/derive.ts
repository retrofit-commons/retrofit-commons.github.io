import { z } from "zod"
import { disputedEntries, nameKey, type Source, type SourceEntry, sources as sourcesSchema, type When, when as whenSchema } from "./definitions.ts"
import { conflict, type Conflict, listed, positionsTaken, rulesOf, undecided } from "./exclusion.ts"
import { labelOf } from "./label.ts"
import { configurationsOfHost, keysOf, valueOf } from "./siblings.ts"
import { configuredPositions, fitting, type Link, type Phrase, phrase } from "./fits.ts"
import type { Edge, Model, Node } from "./model.ts"
import { type Applies, anchorOf, applicability, decider, isHost, notStated, ownerOf, paths, predicate, worlds } from "./when.ts"

export interface Row {
  record: Link
  /** The files that state the row. */
  files: readonly string[]
  applies: Applies
  /** The others the statement is about. */
  involves: Link[]
  /** Where it applies, in words. */
  fits: Phrase
  /** A claim's attributes, such as its result and evidence, by name. */
  says: Record<string, string>
  /** Dimensions of the host that the record says nothing about. */
  notStated: string[]
}

interface Comparison {
  heading: string
  columns: string[]
  /** The page's own row is among them, linking to itself. */
  /** `name` is what the row shows; `record.text` is the record's full title. */
  rows: { record: Link; name: string; files: readonly string[]; current: boolean; values: string[] }[]
  /** How many siblings are left out. */
  more: number
  /** How many differing facts are left out, each still on the sibling's own page. */
  moreColumns: number
}

export interface Page {
  id: string
  /** The files that say what it is. */
  files: readonly string[]
  /** Which sort of record, dimension value or configuration the page is of. */
  recordType: Node["type"]
  title: string
  /** The host whose tables the browser works out, on a page of a host or of one of its dimension values or configurations. */
  host: string | undefined
  /** What sort of thing it is, such as a kind's name. */
  type: string
  /** A fact whose sources disagree lists each value with who says it, and picks none. */
  facts: { label: string; value: string; files: readonly string[]; disputed?: { value: string; sources: Source[] }[] }[]
  /** The files that say what limits it. */
  onlyFiles: readonly string[]
  only: Phrase
  warning: string
  checks: string[]
  notes: string
  url: string
  sources: Source[]
  links: { heading: string; items: Link[] }[]
  /** Each with a note where it is expected to state something it may not have. */
  tables: { heading: string; rows: Row[]; note?: string }[]
  /** It set beside its siblings, by only what differs between them. */
  compare: Comparison[]
  /** What cannot be had with it, gathered by why. */
  /** `own` says the reason starts with the thing ruled out, which `why` then leaves unnamed. */
  ruledOut: { why: Phrase; own: boolean; things: Link[] }[]
}

export interface NavigationItem {
  text: string
  link?: string
  items?: NavigationItem[]
}

const compare = (first: string, second: string): number => first.localeCompare(second, "en-GB", { numeric: true })
const capitalised = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1).replaceAll("-", " ")

const read = z.object({
  when: whenSchema.optional(),
  code: z.string().optional(),
  warning: z.string().optional(),
  checks: z.array(z.string()).optional(),
  notes: z.string().optional(),
  url: z.string().optional(),
  sources: sourcesSchema.optional(),
})

/** A claim, issue, resource or note with what decides whose pages list it. */
type StatementType = "claim" | "issue" | "resource" | "note"

interface Statement {
  record: Node & { type: StatementType }
  order: number
  scope: string[]
  when: When | undefined
  condition: When | undefined
  values: string[]
}

interface Index {
  claimEdges: Map<string, Edge>
  /** Edges by each thing named in any of their roles. */
  participation: Map<string, Edge[]>
  owned: Map<string, Node[]>
  /** Statements by each thing they name, a measure standing for its item. */
  statements: Map<string, Statement[]>
  titles: Map<string, string>
  /** How many of an item's configurations are made of each thing, by item. */
  configurationNames: Map<string, Map<string, number>>
}

const indexes = new WeakMap<Model, Index>()

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key)
  if (list === undefined) map.set(key, [value])
  else list.push(value)
}

const isStatement = (record: Node): record is Statement["record"] => record.type === "claim" || record.type === "issue" || record.type === "resource" || record.type === "note"

/**
 * Looks a model up by what its pages ask for, once, so that the work of one page grows with what is recorded about it and not with the size of the model.
 * A model must not change after its first page is derived.
 */
function indexOf(model: Model): Index {
  const found = indexes.get(model)
  if (found !== undefined) return found
  const index: Index = { claimEdges: new Map(), participation: new Map(), owned: new Map(), statements: new Map(), titles: new Map(), configurationNames: new Map() }
  indexes.set(model, index)
  for (const edge of model.edges) {
    if (edge.claim) index.claimEdges.set(edge.source, edge)
    for (const id of new Set(Object.values(edge.roles).flat())) push(index.participation, id, edge)
  }
  for (const node of model.nodes.values()) if (node.owner !== undefined) push(index.owned, node.owner, node)
  let order = 0
  for (const record of model.records.values()) {
    if (!isStatement(record)) continue
    const { scope, when, values } = limits(model, record.id)
    const condition = effective(model, scope, when)
    const named = condition === undefined ? [] : paths(condition)
    const statement = { record, order: order++, scope, when, condition, values }
    for (const path of new Set([...named.map((each) => anchorOf(model, each)), ...values])) push(index.statements, path, statement)
  }

  return index
}

/** The object of the grouping relation, such as an item's maker. */
function groupOf(model: Model, id: string): Node | undefined {
  for (const edge of indexOf(model).participation.get(id) ?? []) {
    const relation = model.relations.get(edge.relation)
    if (relation?.groups !== true || edge.roles[relation.subject]?.includes(id) !== true) continue

    return model.nodes.get(edge.roles[relation.object]?.[0] ?? "")
  }

  return undefined
}

const claimEdge = (model: Model, id: string): Edge | undefined => indexOf(model).claimEdges.get(id)

/**
 * What another dimension of the item says of a value and not of those sharing its name, such as the body each is made as.
 * It is read from the configurations that list them, so a value no configuration lists has nothing to say.
 */
function madeAs(model: Model, node: Node, others: readonly Node[]): string[] {
  const owned = indexOf(model).owned.get(node.owner ?? "") ?? []
  const configurations = owned.filter((each) => each.type === "configuration").map((each) => listed(each))
  const dimensions = Object.keys(model.kinds.get(model.nodes.get(node.owner ?? "")?.kind ?? "")?.dimensions ?? {})
  const withIt = (value: Node, dimension: string): string => {
    const found = configurations.filter((members) => members.includes(value.id)).flatMap((members) => members.filter((path) => model.nodes.get(path)?.dimension === dimension))

    return [...new Set(found.map((path) => labelOf(model, path)))].sort((first, second) => first.localeCompare(second, "en-GB")).join(" or ")
  }

  return dimensions.flatMap((dimension) => {
    if (dimension === node.dimension) return []
    const mine = withIt(node, dimension)

    return mine !== "" && others.some((other) => withIt(other, dimension) !== mine) ? [mine] : []
  })
}

/** A dimension value's or configuration's name, with what tells it from another of the same name. */
function valueName(model: Model, node: Node): string {
  const others = (indexOf(model).owned.get(node.owner ?? "") ?? []).filter((other) => other.id !== node.id && other.dimension === node.dimension && nameKey(other.name) === nameKey(node.name))
  if (others.length === 0) return node.name
  const { code, from, to } = node.data
  const window = typeof from !== "number" && typeof from !== "string" ? "" : (typeof to === "number" || typeof to === "string" ? `${String(from)} to ${String(to)}` : `from ${String(from)}`)
  const told = [...madeAs(model, node, others), typeof code === "string" ? code : "", window].filter((word) => word !== "")

  return `${node.name} (${told.length === 0 ? node.id.slice(node.id.lastIndexOf("/") + 1) : told.join(", ")})`
}

/** A configuration's own name, or else what it is made of: its item's dimensions in the order the kind declares them, then anything else. */
function madeOf(model: Model, node: Node): string {
  if (typeof node.data.name === "string") return node.name
  const dimensions = Object.keys(model.kinds.get(model.nodes.get(node.owner ?? "")?.kind ?? "")?.dimensions ?? {})
  const members = listed(node).flatMap((path) => model.nodes.get(path) ?? [])
  const rank = (member: Node): number => (member.dimension === undefined ? dimensions.length : dimensions.indexOf(member.dimension))
  const groups = Map.groupBy(
    [...members].sort((first, second) => rank(first) - rank(second)),
    (member) => member.dimension ?? member.id,
  )
  const has = members.map(({ id }) => id)
  const words = [...groups.values()].map((same) => [...new Set(same.map((member) => labelOf(model, member.id, has)))].join(" or "))

  return words.length === 0 ? node.name : words.join(", ")
}

/** What a configuration is made of, with its slug where another of the same item is made of the same. */
function configurationName(model: Model, node: Node): string {
  const index = indexOf(model)
  const owner = node.owner ?? ""
  let counts = index.configurationNames.get(owner)
  if (counts === undefined) {
    counts = new Map()
    for (const other of index.owned.get(owner) ?? []) {
      if (other.type !== "configuration") continue
      const name = madeOf(model, other)
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    index.configurationNames.set(owner, counts)
  }
  const name = madeOf(model, node)

  if ((counts.get(name) ?? 0) <= 1) return name
  const siblings = (index.owned.get(owner) ?? []).filter((other) => other.type === "configuration" && madeOf(model, other) === name)
  const stored = (other: Node): string => listed(other).flatMap((path) => (labelOf(model, path) === model.nodes.get(path)?.name ? [] : [model.nodes.get(path)?.name ?? path])).join(", ")
  const told = stored(node)

  return `${name} (${told !== "" && siblings.every((other) => other.id === node.id || stored(other) !== told) ? told : node.id.slice(node.id.lastIndexOf("/") + 1)})`
}

function title(model: Model, id: string): string {
  const { titles } = indexOf(model)
  const known = titles.get(id)
  if (known !== undefined) return known
  const worked = workedTitle(model, id)
  titles.set(id, worked)

  return worked
}

function workedTitle(model: Model, id: string): string {
  const node = model.nodes.get(id)
  if (node === undefined) return id
  if (node.owner !== undefined) return `${title(model, node.owner)}: ${node.type === "configuration" ? configurationName(model, node) : valueName(model, node)}`
  const { code } = read.parse(node.data)
  if (node.type === "item") {
    const maker = groupOf(model, id)?.name

    return maker === undefined || node.name.startsWith(maker) ? node.name : `${maker} ${node.name}`
  }
  if (node.type === "claim") {
    const edge = claimEdge(model, id)
    const relation = model.relations.get(edge?.relation ?? "")
    if (node.name !== "" || edge === undefined || relation === undefined) return node.name
    const names = (role: string): string => (edge.roles[role] ?? []).map((value) => title(model, value)).join(" and ")

    return `${names(relation.subject)} ${relation.label} ${names(relation.object)}`
  }

  return code === undefined ? node.name : `${code}: ${node.name}`
}

function link(model: Model, id: string): Link {
  return { text: title(model, id), link: `/${id}` }
}

const sorted = (model: Model, ids: Readonly<Iterable<string>>): Link[] => [...new Set(ids)].map((id) => link(model, id)).sort((first, second) => compare(first.text, second.text))

/** A dimension value or configuration by the name that tells it from the others of its item, for where the item is already named. */
function shortName(model: Model, id: string): string {
  const node = model.nodes.get(id)
  if (node?.owner === undefined) return title(model, id)

  return node.type === "configuration" ? configurationName(model, node) : valueName(model, node)
}

/** What limits a statement: its own "when", and for a claim the value of its relation's scope. */
function limits(model: Model, id: string): { scope: string[]; when: When | undefined; values: string[] } {
  const { when } = read.parse(model.nodes.get(id)?.data ?? {})
  const edge = claimEdge(model, id)
  const role = model.relations.get(edge?.relation ?? "")?.scope

  return { scope: role === undefined ? [] : (edge?.roles[role] ?? []), when, values: Object.values(edge?.roles ?? {}).flat() }
}

function effective(model: Model, scope: readonly string[], when: When | undefined): When | undefined {
  if (scope.length === 0) return when
  if (when === undefined) return [...scope]

  return { kind: "and", left: predicate(model, [...scope]), right: predicate(model, when) }
}

const own = new Set(["type", "occupies", "relation", "roles", "when", "name", "notes", "sources", "tested"])

const cite = (entries: readonly SourceEntry[]): Source[] => entries.map((entry) => (typeof entry === "string" ? { url: entry } : entry))

const written = (value: unknown): string => (Array.isArray(value) ? value : [value]).map(String).join(", ")

/** A value as words; a disputed one gives each value and picks none. */
function said(value: unknown): string {
  const found = disputedEntries.safeParse(value)

  return found.success ? `disputed: ${found.data.disputed.map((entry) => written(entry.value)).join(" or ")}` : written(value)
}

/** A fact's value as words: the kind of a note and the sort of evidence are slugs in the data. */
function factWords(key: string, value: unknown): string {
  if (key === "noteType") return capitalised(String(value))

  return key === "evidence" ? written(value).replaceAll("-", " ") : written(value)
}

/** A claim's attributes, as words. */
function says(model: Model, node: Node): Record<string, string> {
  if (node.type === "note") return { Kind: capitalised(String(node.data.noteType)) }
  if (node.type !== "claim") return {}

  const attributes = model.relations.get(claimEdge(model, node.id)?.relation ?? "")?.attributes
  // A choice is a slug in the data and words on a page.
  const worded = (key: string, value: unknown): string => (attributes?.[key]?.type === "choice" || key === "evidence" ? said(value).replaceAll("-", " ") : said(value))

  return Object.fromEntries(Object.entries(node.data).flatMap(([key, value]): [string, string][] => (own.has(key) ? [] : [[capitalised(key), worded(key, value)]])))
}

/** What a thing and its dimension values and configurations can be said to include: everything a page about it covers. */
function covered(model: Model, host: string): Set<string> {
  const values = indexOf(model).owned.get(host) ?? []

  return new Set([host, ...values.map(({ id }) => id), ...values.flatMap((node) => (node.type === "configuration" ? listed(node) : []))])
}

/** What a page of `id` lists, under each heading. */
export function tables(model: Model, id: string): Page["tables"] {
  const target = model.nodes.get(id)
  // An organisation's page lists what it offers.
  if (target === undefined || (target.type !== "item" && target.type !== "organisation" && target.owner === undefined)) return []
  const place = target.owner !== undefined || isHost(model, id)
  const relevant = place ? covered(model, ownerOf(model, id)) : new Set([id])
  const index = indexOf(model)
  const found = new Set([...relevant].flatMap((path) => index.statements.get(path) ?? []))
  const headed = [...found].sort((first, second) => first.order - second.order).flatMap(({ record, scope, when, condition, values }): { heading: string; row: Row }[] => {
    const stated = condition === undefined ? "yes" : applicability(model, condition, id)
    /* A page that is not about a place lists what names it, whatever else the record needs.
       A claim that places something is no surer than the thing is here; one that cannot be had is listed as ruled out instead. */
    const placed = place && record.type === "claim" ? placedBy(model, record.id).map((thing) => availability(model, id, thing)) : []
    const applies = !place && values.includes(id) ? "yes" : [stated, ...placed].reduce((first, second) => (first === "no" || second === "no" ? "no" : first === "yes" ? second : first))
    if (applies === "no") return []
    const edge = claimEdge(model, record.id)
    const relation = model.relations.get(edge?.relation ?? "")
    let heading = { claim: "", issue: "Issues", resource: "Resources", note: "Research notes" }[record.type]
    if (relation !== undefined) heading = capitalised((edge?.roles[relation.object] ?? []).some((value) => relevant.has(value)) ? relation.inverse : relation.label)
    const involves = sorted(
      model,
      values.filter((value) => value !== id && !scope.includes(value)),
    )

    const things = record.type === "claim" ? placedBy(model, record.id) : []
    const fits = aboutHost(model, values, condition) ? fitting(model, { at: id, scope, when, things, applies, conditionOnly: relation?.conditionOnly === true }) : []

    return [{ heading, row: { record: link(model, record.id), files: model.files(record.id), applies, involves, fits, says: says(model, record), notStated: place && condition !== undefined ? notStated(model, condition, id) : [] } }]
  })

  settleRivals(model, ownerOf(model, id), headed)
  const listedTables: Page["tables"] = [...Map.groupBy(headed, ({ heading }) => heading)].map(([heading, entries]) => ({
    heading,
    rows: entries.map(({ row }) => row).sort((first, second) => compare(first.record.text, second.record.text)),
  }))

  return expected(model, target, listedTables).sort((first, second) => compare(first.heading, second.heading))
}

/**
 * Where more things than a position holds are each reported as come with, under the same limits as far as the page can tell, which one a unit has is not known.
 */
function settleRivals(model: Model, host: string, headed: readonly { row: Row }[]): void {
  const kind = model.kinds.get(model.nodes.get(host)?.kind ?? "")
  const reported = headed.flatMap(({ row }) => {
    const id = row.record.link.slice(1)
    const relation = model.relations.get(claimEdge(model, id)?.relation ?? "")
    const open = row.fits.every((part) => part === "Yes" || part === "No limit recorded")

    return relation?.reportsFitted === true && open ? placedBy(model, id).map((thing) => ({ row, thing })) : []
  })
  for (const [position, { name, holds }] of Object.entries(kind?.positions ?? {})) {
    const taking = reported.filter(({ thing }) => positionsTaken(model, thing, { host }).includes(position))
    if (new Set(taking.map(({ thing }) => thing)).size > holds) for (const { row } of taking) row.fits = [`${name} not established`]
  }
}

/** The tables, with those the target's kind expects, each saying how far it is established. */
function expected(model: Model, target: Node, found: Page["tables"]): Page["tables"] {
  const headings = (model.kinds.get(target.kind ?? "")?.expects ?? []).map((id) => capitalised(model.relations.get(id)?.label ?? ""))
  const missing = headings.filter((heading) => found.every((table) => table.heading !== heading)).map((heading) => ({ heading, rows: [], note: "Not established." }))

  return [...found.map((table) => (headings.includes(table.heading) ? { ...table, note: "Not established for any other market, edition or variant." } : table)), ...missing]
}

/** The things a claim says go on a host. */
function placedBy(model: Model, claim: string): string[] {
  const edge = claimEdge(model, claim)
  const relation = model.relations.get(edge?.relation ?? "")
  if (relation?.effect?.type !== "places" || edge === undefined) return []
  const failed = !(rulesOf(model).placed.get(edge.roles[relation.subject]?.[0] ?? "") ?? []).includes(edge)

  return failed ? [] : (edge.roles[relation.subject] ?? [])
}

/** Why a thing can be had in no way that what `id` names can be, or undefined when it may be. */
function ruledBy(model: Model, id: string, thing: string): Conflict | undefined {
  const found = worlds(model, id).map((world) => (world.has.has(thing) || world.either.has(thing) ? undefined : conflict(model, world, [thing], { decide: decider(model) })))

  return found.every((each) => each !== undefined) ? found[0] : undefined
}

/** Whether a thing can be had by what `id` names: "depends" when some ways of being it can and others cannot, or a limit is not settled. */
function availability(model: Model, id: string, thing: string): Applies {
  const deciding = { decide: decider(model) }
  const found = new Set(
    worlds(model, id).map((world): Applies => {
      if (world.has.has(thing)) return "yes"
      if (conflict(model, world, [thing], deciding) !== undefined) return "no"

      return undecided(model, world, thing, deciding) ? "depends" : "yes"
    }),
  )
  const [only] = found

  return found.size === 1 && only !== undefined ? only : "depends"
}

/** Whether exclusion can concern a thing at all: it takes a position, or a relationship that excludes or limits names it. */
function concerned(model: Model, thing: string): boolean {
  const { requires, excludes, only, placed } = rulesOf(model)

  return positionsTaken(model, thing).length > 0 || [requires, excludes, only, placed].some((each) => each.has(thing))
}

/** A conflict in words. `thing` is left unnamed where the reason is its own, so that things ruled out for one reason read as one. */
export function reasoned(model: Model, { chain, reason }: Conflict, thing?: string): Phrase {
  const named = (id: string): Link => link(model, id)
  const steps: Phrase = chain.flatMap(([from, to]): Phrase => [named(from), " requires ", named(to), ", and "])
  const listedOut = (ids: readonly string[]): Phrase => ids.flatMap((each, index): Phrase => (index === 0 ? [named(each)] : [" and ", named(each)]))
  if (reason.type === "position") {
    const position = model.kinds.get(reason.kind)?.positions?.[reason.position]

    return [...steps, `the ${position?.name ?? reason.position} position of a ${model.kinds.get(reason.kind)?.name ?? "host"} holds ${String(position?.holds ?? 1)}, and is taken by `, ...listedOut(reason.takers.filter((each) => each !== thing))]
  }
  if (reason.type === "excludes") return [...steps, named(reason.first), " is incompatible with ", named(reason.second)]
  if (reason.type === "replaces") return [...steps, named(reason.part), " replaces ", named(reason.replaced)]
  if (reason.type === "dimension") return [...steps, ...listedOut(reason.values), " are alternatives"]
  const allowed = reason.when.flatMap((when, index): Phrase => (index === 0 ? phrase(model, when) : [" or ", ...phrase(model, when)]))
  const because = reason.because === undefined ? [] : [": ", ...reasoned(model, { chain: [], reason: reason.because })]

  return [...steps, named(reason.thing), " is available only with ", ...allowed, ...because]
}

/**
 * What cannot be had with `id`. A page about a place asks of what is recorded on its host; a page about a thing asks of what is recorded on the same hosts.
 */
export function ruledOut(model: Model, id: string): Page["ruledOut"] {
  const node = model.nodes.get(id)
  if (node === undefined || (node.type !== "item" && node.owner === undefined)) return []
  const place = node.owner !== undefined || isHost(model, id)
  if (!place && !concerned(model, id)) return []
  const { hosts } = rulesOf(model)
  const mine = hosts.get(id)
  const owner = ownerOf(model, id)
  const candidates = [...model.records.values()].filter((each) => {
    if (each.type !== "item" || each.id === id || isHost(model, each.id) || !concerned(model, each.id)) return false
    const theirs = hosts.get(each.id)
    if (place) return theirs?.has(owner) === true

    return mine === undefined || theirs === undefined || !mine.isDisjointFrom(theirs)
  })
  const found = candidates.flatMap(({ id: thing }) => {
    const reason = ruledBy(model, id, thing)

    if (reason === undefined) return []
    const why = reasoned(model, reason, thing)
    const [first, next] = why
    // A reason that starts with the thing itself is worded without it, so that things ruled out alike read as one.
    const itself = typeof first === "object" && first.link === `/${thing}` && typeof next === "string" && /^ (?:requires|is|replaces) /.test(next)

    return [{ thing, own: itself, why: itself ? why.slice(1) : why }]
  })

  return [...Map.groupBy(found, (each) => JSON.stringify([each.own, each.why])).values()].map((same) => ({ why: same[0]?.why ?? [], own: same[0]?.own ?? false, things: sorted(model, same.map(({ thing }) => thing)) }))
}

/** The other ends of every statement about `id`, under what each is to it. Claims on a thing are in its tables instead. */
function links(model: Model, id: string): Page["links"] {
  const found = new Map<string, string[]>()
  const add = (heading: string, others: readonly string[]): void => {
    if (others.length > 0) found.set(heading, [...(found.get(heading) ?? []), ...others])
  }
  const index = indexOf(model)
  const stated = index.claimEdges.get(id)
  const about = new Set([...(index.participation.get(id) ?? []).filter((edge) => !edge.claim), ...(stated === undefined ? [] : [stated])])
  for (const edge of about) {
    const relation = model.relations.get(edge.relation)
    if (relation === undefined || relation.field === "when") continue
    if (edge.claim) {
      // A claim's own page leads to each thing it is about.
      for (const [role, values] of Object.entries(edge.roles)) add(capitalised(role), values)
      continue
    }
    for (const [role, values] of Object.entries(edge.roles)) {
      if (!values.includes(id)) continue
      add(capitalised(role === relation.subject ? relation.label : relation.inverse), Object.entries(edge.roles).flatMap(([other, list]) => (other === role ? [] : list)))
    }
  }
  const node = model.nodes.get(id)
  if (node?.owner !== undefined) add("Part of", [node.owner])
  for (const type of ["dimension", "configuration"] as const) {
    const values = (index.owned.get(id) ?? []).filter((each) => each.type === type)
    const kind = model.kinds.get(node?.kind ?? "")
    for (const value of values) add(type === "configuration" ? "Configurations" : (kind?.dimensions?.[value.dimension ?? ""]?.name ?? ""), [value.id])
  }

  const named = ({ text, link: to }: Link): Link => ({ link: to, text: model.nodes.get(to.slice(1))?.owner === id ? shortName(model, to.slice(1)) : text })

  return [...found].sort(([first], [second]) => compare(first, second)).map(([heading, ids]) => ({ heading, items: sorted(model, ids).map((each) => named(each)) }))
}

const described = new Set(["type", "occupies", "kind", "relation", "roles", "when", "name", "notes", "sources", "warning", "checks", "url", "configurations", "of", "configurationsPartial", "tested", "variations"])

/** The files that say one field of a record. A field nothing states, such as what a kind implies, is put right where the record is. */
function filesOf(model: Model, id: string, field: string): readonly string[] {
  const stated = model.files(`${id}/${field}`)

  return stated.length > 0 ? stated : model.files(id)
}

function facts(model: Model, node: Node): Page["facts"] {
  const dimensions = model.kinds.get(node.kind ?? "")?.dimensions ?? {}
  const linked = new Set([...model.relations.values()].map(({ field }) => field?.replace("configurations.*.", "")))

  return Object.entries(node.data)
    .filter(([key]) => !described.has(key) && !linked.has(key) && !Object.hasOwn(dimensions, key))
    .map(([key, value]) => {
      const label = capitalised(key.replaceAll(/([A-Z])/g, " $1").toLowerCase())
      const found = disputedEntries.safeParse(value)
      const files = filesOf(model, node.id, key)
      if (!found.success) return { label, value: factWords(key, value), files }

      return { label, files, value: "Sources disagree", disputed: found.data.disputed.map((entry) => ({ value: written(entry.value), sources: cite(entry.sources) })) }
    })
}

/** What a configuration is made of, one fact for each dimension and position of its host, saying which are not recorded. */
function parts(model: Model, node: Node): Page["facts"] {
  if (node.type !== "configuration") return []
  const kind = model.kinds.get(model.nodes.get(node.owner ?? "")?.kind ?? "")
  const members = listed(node)
  const positions = configuredPositions(model, node.owner ?? "")
  const fact = (label: string, holding: readonly string[]): Page["facts"][number] => ({
    label,
    files: filesOf(model, node.id, "of"),
    value: holding.length === 0 ? "Not established" : holding.map((path) => labelled(model, path, members)).join(" or "),
  })

  return [
    ...Object.entries(kind?.dimensions ?? {}).map(([key, { name }]) => fact(name, members.filter((path) => model.nodes.get(path)?.dimension === key))),
    ...Object.entries(kind?.positions ?? {}).flatMap(([key, { name }]) => (positions.has(key) ? [fact(name, members.filter((path) => positionsTaken(model, path).includes(key)))] : [])),
  ]
}

/** A part by its label, with its name where that says more. */
function labelled(model: Model, path: string, has: readonly string[]): string {
  const label = labelOf(model, path, has)
  const name = model.nodes.get(path)?.name ?? path

  return label === name ? label : `${label} (${name})`
}

/** The names of the positions a thing takes unless a claim says otherwise. */
function takes(model: Model, id: string): Page["facts"] {
  const hosts = [...model.kinds.values()].filter((kind) => kind.host === true)
  const names = positionsTaken(model, id).map((position) => hosts.map((kind) => kind.positions?.[position]?.name).find((name) => name !== undefined) ?? position)

  return names.length === 0 ? [] : [{ label: "Takes the position of", value: names.join(", "), files: filesOf(model, id, "occupies") }]
}

function typeName(model: Model, node: Node): string {
  if (node.owner !== undefined) {
    const kind = model.kinds.get(model.nodes.get(node.owner)?.kind ?? "")

    return node.dimension === undefined ? "Configuration" : (kind?.dimensions?.[node.dimension]?.name ?? node.dimension)
  }
  if (node.type === "item") return model.kinds.get(node.kind ?? "")?.name ?? "Item"
  if (node.type === "claim") return `Claim: ${model.relations.get(claimEdge(model, node.id)?.relation ?? "")?.label ?? ""}`

  return capitalised(node.type)
}

/** As many siblings as are read at a glance: those nearest the page's own in order. */
const mostSiblings = 8
/** The most differing facts a comparison shows: a thing with a full specification differs in scores of them, and every one would be repeated on each sibling's page. */
const mostFacts = 12

/** Rows cut to the page's neighbours, and columns cut to those that differ. */
function differing(heading: string, columns: readonly string[], rows: Comparison["rows"]): Comparison[] {
  const at = Math.max(rows.findIndex(({ current }) => current), 0)
  const from = Math.max(0, Math.min(at - Math.floor(mostSiblings / 2), rows.length - mostSiblings))
  const shown = rows.slice(from, from + mostSiblings)
  const differ = columns.flatMap((_, index) => (new Set(shown.map(({ values }) => values[index])).size > 1 ? [index] : []))
  const kept = differ.slice(0, mostFacts)
  if (shown.length < 2) return []

  return [{ heading, columns: kept.map((index) => columns[index] ?? ""), rows: shown.map((row) => ({ ...row, values: kept.map((index) => row.values[index] ?? "") })), more: rows.length - shown.length, moreColumns: differ.length - kept.length }]
}

/** The configurations that have a dimension value, by what differs between them. */
function madeWith(model: Model, node: Node): Comparison[] {
  const host = node.owner ?? ""
  const keys = keysOf(model, host).filter(({ key }) => key !== node.dimension)
  const rows = configurationsOfHost(model, host)
    .filter((each) => listed(each).includes(node.id))
    .map((each) => ({ record: link(model, each.id), name: shortName(model, each.id), files: model.files(each.id), current: false, values: keys.map((key) => valueOf(model, each, key)) }))
    .sort((first, second) => compare(first.record.text, second.record.text))
  const kept = keys.flatMap((_, index) => (new Set(rows.map(({ values }) => values[index])).size > 1 ? [index] : []))

  return rows.length < 2
    ? []
    : [{ heading: "Configurations compared", columns: kept.map((index) => keys[index]?.name ?? ""), rows: rows.map((row) => ({ ...row, values: kept.map((index) => row.values[index] ?? "") })), more: 0, moreColumns: 0 }]
}

/** What makes another record a sibling: of the same sort and place. */
function siblingGroup(model: Model, node: Node): string | undefined {
  if (node.owner !== undefined) return node.dimension === undefined ? undefined : `${node.owner} ${node.dimension}`
  if (node.type === "item") return `item ${node.kind ?? ""} ${groupOf(model, node.id)?.id ?? ""}`
  const edge = claimEdge(model, node.id)
  const about = Object.values(edge?.roles ?? {}).flat().find((path) => isHost(model, path)) ?? listedHost(model, node)

  return about === undefined ? undefined : `${node.type} ${edge?.relation ?? ""} ${about}`
}

/** The first host a record's condition names. */
function listedHost(model: Model, node: Node): string | undefined {
  const { when } = read.parse(node.data)

  return when === undefined ? undefined : paths(when).map((path) => ownerOf(model, anchorOf(model, path))).find((path) => isHost(model, path))
}

const siblingGroups = new WeakMap<Model, Map<string | undefined, Node[]>>()

/** The page's thing set beside its siblings, by the facts that differ between them. */
function peers(model: Model, node: Node): Comparison[] {
  let groups = siblingGroups.get(model)
  if (groups === undefined) {
    groups = Map.groupBy([...model.nodes.values()], (each) => siblingGroup(model, each))
    siblingGroups.set(model, groups)
  }
  const group = siblingGroup(model, node)
  const same = group === undefined ? [] : (groups.get(group) ?? [])
  if (same.length < 2) return []
  const ordered = same.map((each) => ({ node: each, record: link(model, each.id) })).sort((first, second) => compare(first.record.text, second.record.text))
  const at = ordered.findIndex((each) => each.node.id === node.id)
  const from = Math.max(0, Math.min(at - Math.floor(mostSiblings / 2), ordered.length - mostSiblings))
  // Only the rows shown are worked out, so that a page costs the same however many siblings there are.
  const near = ordered.slice(from, from + mostSiblings).map((each) => ({ ...each, facts: siblingFacts(model, each.node) }))
  const columns = [...new Set(near.flatMap((each) => [...each.facts.keys()]))]
  const [found] = differing("Compared with its siblings", columns, near.map((each) => ({ record: each.record, name: shortName(model, each.node.id), files: model.files(each.node.id), current: each.node.id === node.id, values: columns.map((column) => each.facts.get(column) ?? "") })))

  return found === undefined || found.columns.length === 0 ? [] : [{ ...found, more: ordered.length - near.length }]
}

const asText = (phrased: Phrase): string => phrased.map((part) => (typeof part === "string" ? part : part.text)).join("")

/** The short facts of a record that can set it apart. */
function siblingFacts(model: Model, node: Node): Map<string, string> {
  const stated = facts(model, node).map(({ label, value }) => [label, value] as const)
  const { code, when } = read.parse(node.data)
  // A note's one attribute is its kind, which its facts already give.
  const attributes = node.type === "note" ? [] : Object.entries(says(model, node)).filter(([key]) => key !== "Edition")

  return new Map([...(code === undefined ? [] : [["Code", code] as const]), ...stated, ...attributes, ...(when === undefined ? [] : [["Only", asText(phrase(model, when))] as const])])
}

function comparisonsOf(model: Model, id: string): Comparison[] {
  const node = model.nodes.get(id)
  if (node === undefined || node.type === "configuration") return []

  return [...(node.dimension === undefined ? [] : madeWith(model, node)), ...peers(model, node)]
}

/** A page's title and what sort of thing it is of, without working out the rest of the page. */
export function pageHeading(model: Model, id: string): { title: string; type: string } {
  const node = model.nodes.get(id)
  if (node === undefined) throw new Error(`unknown reference ${id}`)

  return { title: title(model, id), type: typeName(model, node) }
}

export function pageModel(model: Model, id: string): Page {
  const node = model.nodes.get(id)
  if (node === undefined) throw new Error(`unknown reference ${id}`)
  const data = read.parse(node.data)

  return {
    id,
    files: model.files(id),
    recordType: node.type,
    title: title(model, id),
    host: node.owner ?? (node.type === "item" && isHost(model, id) ? id : undefined),
    type: typeName(model, node),
    facts: [...parts(model, node), ...facts(model, node), ...takes(model, id)],
    only: phrase(model, data.when ?? []),
    onlyFiles: filesOf(model, id, "when"),
    warning: data.warning ?? "",
    checks: data.checks ?? [],
    notes: data.notes ?? "",
    url: data.url ?? "",
    sources: cite(data.sources ?? []),
    links: links(model, id),
    compare: comparisonsOf(model, id),
    tables: tables(model, id),
    ruledOut: ruledOut(model, id),
  }
}

/** A page for every record, dimension value and configuration, by its path. */
export function pages(model: Model): Map<string, Page> {
  return new Map([...model.nodes.keys()].map((id) => [id, pageModel(model, id)]))
}

const byText = (items: readonly NavigationItem[]): NavigationItem[] => [...items].sort((first, second) => compare(first.text, second.text))

/** Items by kind, then by what the grouping relation puts them under, then by name, each with the guides filed in its folder. */
export function navigation(model: Model): NavigationItem[] {
  const items = [...model.records.values()].filter((node) => node.type === "item")
  const relation = [...model.relations.values()].find(({ groups }) => groups === true)
  const ungrouped = `${capitalised(relation?.object ?? "")} not recorded`
  const leaf = (node: Node): NavigationItem => {
    const guides = [...model.documents.keys()].filter((id) => id.startsWith(`${node.id}/`))
    const item = { text: node.name, link: `/${node.id}` }

    return guides.length === 0 ? item : { ...item, items: byText(guides.map((id) => ({ text: model.nodes.get(id)?.name ?? id, link: `/${id}` }))) }
  }

  return byText(
    [...Map.groupBy(items, (node) => model.kinds.get(node.kind ?? "")?.name ?? "")].map(([text, kin]) => {
      if (relation === undefined) return { text, items: byText(kin.map((node) => leaf(node))) }
      const groups = [...Map.groupBy(kin, (node) => groupOf(model, node.id)?.name ?? ungrouped)].map(([name, list]) => ({ text: name, items: byText(list.map((node) => leaf(node))) }))

      return { text, items: [...byText(groups.filter((group) => group.text !== ungrouped)), ...groups.filter((group) => group.text === ungrouped)] }
    }),
  )
}

export interface Entry {
  record: Link
  files: readonly string[]
  /** A kind's name, or what sort of record it is. */
  type: string
  /** What the grouping relation puts an item under. */
  group: string
  involves: Link[]
  /** Where it applies, in words. */
  fits: Phrase
  says: Record<string, string>
}

/** Whether a statement says anything of a host, so that where it fits can be asked. */
function aboutHost(model: Model, values: readonly string[], condition: When | undefined): boolean {
  const named = [...values, ...(condition === undefined ? [] : paths(condition))]

  return named.some((path) => isHost(model, ownerOf(model, anchorOf(model, path))))
}

/** A condition with the hosts it is about named before it, unless it names them itself. */
function hosted(model: Model, when: When): Phrase {
  const named = paths(when)
  const hosts = [...new Set(named.map((path) => ownerOf(model, anchorOf(model, path))))].filter((path) => isHost(model, path) && !named.includes(path))
  const words = phrase(model, when)

  return hosts.length === 0 ? words : [...hosts.flatMap((host, index) => (index === 0 ? phrase(model, host) : [", ", ...phrase(model, host)])), ": ", ...words]
}

/**
 * Where a listed record applies. A claim is worded as its host's page words it, with what the things it places require and are limited to.
 * An issue that nothing limits says so, and one that something limits names the hosts its condition does not, which a list has no page to supply; a thing is not limited by being listed.
 */
function listedFits(model: Model, node: Node): Phrase {
  const { scope, when, values } = limits(model, node.id)
  if (node.type !== "claim") {
    if (when !== undefined) return hosted(model, when)

    return node.type === "issue" ? ["No limit recorded"] : []
  }
  if (!aboutHost(model, values, effective(model, scope, when))) return []
  const hosts = (scope.length > 0 ? scope : values).filter((path) => isHost(model, path))
  const [host, ...others] = hosts
  if (host === undefined || others.length > 0) return when === undefined ? ["No limit recorded"] : hosted(model, when)
  const conditionOnly = model.relations.get(claimEdge(model, node.id)?.relation ?? "")?.conditionOnly === true

  return fitting(model, { at: host, scope, when, things: placedBy(model, node.id), applies: "depends", conditionOnly })
}

/** Every record of one type, with what a list of them shows. */
export function listing(model: Model, type: Node["type"]): Entry[] {
  return [...model.records.values()]
    .filter((node) => node.type === type)
    .map((node) => ({
      record: link(model, node.id),
      files: model.files(node.id),
      type: typeName(model, node),
      group: groupOf(model, node.id)?.name ?? "",
      involves: sorted(model, Object.values(claimEdge(model, node.id)?.roles ?? {}).flat()),
      fits: listedFits(model, node),
      says: says(model, node),
    }))
    .sort((first, second) => compare(first.record.text, second.record.text))
}
