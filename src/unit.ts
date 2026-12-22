import { reasoned } from "./derive.ts"
import { conflict, type Conflict, listed, positionsTaken } from "./exclusion.ts"
import type { Phrase } from "./fits.ts"
import type { Model, Node } from "./model.ts"
import { decider } from "./when.ts"

/* One unit of a host, as far as someone has said what it is: the choices a host offers, their form in an address, and what follows from them. */

interface Choice {
  /** As written in an address. */
  value: string
  label: string
  path: string
}

export interface Group {
  /** The address parameter. */
  key: string
  name: string
  /** Whether several may be chosen. */
  many: boolean
  choices: Choice[]
}

const options = "options"

const compare = (first: string, second: string): number => first.localeCompare(second, "en-GB", { numeric: true })

const slugOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1)

/** Choices in a fixed order, with their slugs added to names that would otherwise read the same. */
function choicesOf(nodes: readonly Node[]): Choice[] {
  const sorted = [...nodes].sort((first, second) => compare(first.name, second.name) || compare(first.id, second.id))
  const shared = new Set(sorted.map(({ name }) => name).filter((name, index, all) => all.indexOf(name) !== index))

  return sorted.map(({ id, name }) => ({ value: slugOf(id), label: shared.has(name) ? `${name} (${slugOf(id)})` : name, path: id }))
}

/** What a host offers to choose, in the order an address writes it: its dimensions, what fills its positions in its configurations, then its options. */
export function groupsOf(model: Model, host: string): Group[] {
  const kind = model.kinds.get(model.nodes.get(host)?.kind ?? "")
  const owned = [...model.nodes.values()].filter((node) => node.owner === host)
  const dimensions = Object.entries(kind?.dimensions ?? {}).map(([key, { name }]) => ({ key, name, many: false, choices: choicesOf(owned.filter((node) => node.dimension === key)) }))
  const members = [...new Set(owned.flatMap((node) => (node.type === "configuration" ? listed(node) : [])))].flatMap((path) => model.nodes.get(path) ?? []).filter((node) => node.type === "item")
  const positions = Object.entries(kind?.positions ?? {}).map(([key, { name }]) => ({ key, name, many: false, choices: choicesOf(members.filter((node) => positionsTaken(model, node.id).includes(key))) }))
  const codes = [...coded(model, host)].sort((first, second) => compare(first.code, second.code))

  return [...dimensions, ...positions, { key: options, name: "Options", many: true, choices: codes.map(({ code, node }) => ({ value: code.toLowerCase(), label: `${code} ${node.name}`, path: node.id })) }].filter(
    (group) => group.choices.length > 0,
  )
}

/** The items with a code that are recorded on the host. */
function coded(model: Model, host: string): { code: string; node: Node }[] {
  const named = new Set(model.edges.filter((edge) => Object.values(edge.roles).some((values) => values.includes(host))).flatMap((edge) => Object.values(edge.roles).flat()))

  return [...named].flatMap((id) => {
    const node = model.nodes.get(id)
    const code = node?.data.code

    return node !== undefined && typeof code === "string" && model.kinds.get(node.kind ?? "")?.codeWord !== undefined ? [{ code, node }] : []
  })
}

/** The paths an address chooses, in the fixed order. What is not one of the choices is ignored. */
export function pick(groups: readonly Group[], search: Readonly<URLSearchParams>): string[] {
  return groups.flatMap((group) => {
    const given = search.getAll(group.key).flatMap((value) => value.split(","))
    const chosen = group.choices.filter(({ value }) => given.includes(value)).map(({ path }) => path)

    return group.many ? chosen : chosen.slice(0, 1)
  })
}

/** The choices as the query of an address, without the "?". Slugs need no encoding, and the commas are left readable. */
export function query(groups: readonly Group[], chosen: readonly string[]): string {
  return groups
    .flatMap((group) => {
      const values = group.choices.filter(({ path }) => chosen.includes(path)).map(({ value }) => value)

      return values.length === 0 ? [] : [`${group.key}=${values.join(",")}`]
    })
    .join("&")
}

/** The options of the host named in pasted text, such as a data card. Only codes the host records are taken, so nothing else of the text, a VIN included, is kept. */
export function pastedOptions(groups: readonly Group[], text: string): string[] {
  const words = new Set(text.toLowerCase().split(/[^a-z0-9]+/))

  return groups.flatMap((group) => (group.key === options ? group.choices.filter(({ value }) => words.has(value)).map(({ path }) => path) : []))
}

export interface Unit {
  /** The model, with the unit in it where anything is chosen. */
  model: Model
  /** What to ask the tables of. */
  at: string
  /** What every matching configuration has that was not chosen. */
  inferred: string[]
  /** The only recorded configuration that has everything chosen, where there is one. */
  configuration: string | undefined
  /** Two of the choices that cannot be had together, and why. */
  clash: { first: string; second: string; why: Phrase } | undefined
}

/** What the page of `id` already says of the unit. */
function fixed(model: Model, id: string): string[] {
  const node = model.nodes.get(id)
  if (node?.owner === undefined) return []

  return node.type === "configuration" ? listed(node) : [id]
}

/** Narrows the page of `id`, a host or one of its dimension values or configurations, by what has been chosen. */
export function narrow(model: Model, id: string, chosen: readonly string[]): Unit {
  const node = model.nodes.get(id)
  const host = node?.owner ?? id
  if (chosen.length === 0) return { model, at: id, inferred: [], configuration: undefined, clash: undefined }
  const all = [...new Set([...fixed(model, id), ...chosen])]
  const made = all.filter((path) => model.nodes.get(path)?.data.code === undefined || model.nodes.get(path)?.owner === host)
  const matching = [...model.nodes.values()].filter((each) => each.type === "configuration" && each.owner === host && made.every((path) => listed(each).includes(path)))
  const [first, ...others] = made.length === 0 ? [] : matching
  const inferred = first === undefined ? [] : listed(first).filter((path) => !all.includes(path) && others.every((each) => listed(each).includes(path)))
  const at = `${host}/configurations/this-unit`
  const unit: Node = { id: at, name: "This unit", type: "configuration", owner: host, data: { of: [...all, ...inferred] } }
  const narrowed: Model = { ...model, nodes: new Map([...model.nodes, [at, unit]]) }

  return { model: narrowed, at, inferred, configuration: first !== undefined && others.length === 0 ? first.id : undefined, clash: clashOf(model, host, chosen) }
}

/** Why the paths cannot all be had on the host, where records give a reason. An unrecorded combination gives none. */
function reasonAgainst(model: Model, host: string, paths: readonly string[]): Conflict | undefined {
  return conflict(model, { host, has: new Set(), either: new Set() }, paths, { decide: decider(model) })
}

function clashOf(model: Model, host: string, chosen: readonly string[]): Unit["clash"] {
  if (reasonAgainst(model, host, chosen) === undefined) return undefined
  const pairs = chosen.flatMap((first, index) => chosen.slice(index + 1).map((second) => [first, second] as const))
  for (const [first, second] of pairs) {
    const found = reasonAgainst(model, host, [first, second])
    if (found !== undefined) return { first, second, why: reasoned(model, found) }
  }

  return undefined
}
