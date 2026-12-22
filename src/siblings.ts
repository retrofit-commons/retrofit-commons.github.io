import { listed, positionsTaken } from "./exclusion.ts"
import { configuredPositions, type Link, type Phrase } from "./fits.ts"
import { labelOf } from "./label.ts"
import type { Model, Node } from "./model.ts"
import { reasonAgainst } from "./unit.ts"
import { reasoned, tables } from "./derive.ts"

/* What sets a configuration apart from the others of its host. */

const notEstablished = "Not established"

interface Key {
  key: string
  name: string
  holds: (path: string) => boolean
}

/** What a host's configurations can differ in: its dimensions and the positions they say what fills. */
export function keysOf(model: Model, host: string): Key[] {
  const kind = model.kinds.get(model.nodes.get(host)?.kind ?? "")
  const positions = configuredPositions(model, host)

  return [
    ...Object.entries(kind?.dimensions ?? {}).map(([key, { name }]) => ({ key, name, holds: (path: string) => model.nodes.get(path)?.owner === host && model.nodes.get(path)?.dimension === key })),
    ...Object.entries(kind?.positions ?? {}).flatMap(([key, { name }]) => (positions.has(key) ? [{ key, name, holds: (path: string) => positionsTaken(model, path).includes(key) }] : [])),
  ]
}

/** What a configuration has for one key, in words. */
export function valueOf(model: Model, configuration: Node, { holds }: Key, also: readonly string[] = []): string {
  const members = listed(configuration)
  const found = [...new Set(members.filter((path) => holds(path)).map((path) => labelOf(model, path, [...members, ...also])))].sort((first, second) => first.localeCompare(second, "en-GB"))

  return found.length === 0 ? notEstablished : found.join(" or ")
}

export function configurationsOfHost(model: Model, host: string): Node[] {
  return [...model.nodes.values()].filter((node) => node.type === "configuration" && node.owner === host)
}

export interface Option {
  label: string
  current: boolean
  /** The configuration that choosing it leads to, where one is recorded. */
  to: string | undefined
  /** The other things that change with it. */
  also: string[]
  /** Why it leads nowhere. */
  why: Phrase | undefined
}

export interface Row {
  name: string
  options: Option[]
}

/** One row for each thing that varies between the configurations of the page's host, with where each of its values leads. */
export function switcher(model: Model, id: string): Row[] {
  const here = model.nodes.get(id)
  if (here?.owner === undefined) return []
  const host = here.owner
  const keys = keysOf(model, host)
  const all = configurationsOfHost(model, host)
  const values = new Map(all.map((node) => [node.id, keys.map((key) => valueOf(model, node, key))]))
  const mine = values.get(id) ?? []
  const spread = keys.map((_, at) => new Set(all.map((node) => values.get(node.id)?.[at])).size)
  // What varies most is what a unit is known by first, such as a car's variant: a choice of anything else keeps it.
  const anchor = spread.indexOf(Math.max(...spread))

  return keys.flatMap((key, at) => {
    const seen = [...new Set(all.map((node) => values.get(node.id)?.[at] ?? notEstablished))]
      .filter((value) => value !== notEstablished || value === mine[at])
      .sort((first, second) => first.localeCompare(second, "en-GB", { numeric: true }))
    if (seen.length < 2) return []
    const options = seen.map((label): Option => {
      if (label === mine[at]) return { label, current: true, to: id, also: [], why: undefined }
      const same = (node: Node): number => (values.get(node.id) ?? []).filter((value, index) => index !== at && value === mine[index]).length
      const candidates = all.filter((node) => values.get(node.id)?.[at] === label && (at === anchor || values.get(node.id)?.[anchor] === mine[anchor]))
      const [best] = [...candidates].sort((first, second) => same(second) - same(first))
      if (best === undefined) return { label, current: false, to: undefined, also: [], why: unrecorded(model, { host, key, label, known: keys[anchor], anchor: mine[anchor] ?? "", all, here }) }
      const also = keys.flatMap(({ name }, index) => (index !== at && values.get(best.id)?.[index] !== mine[index] ? [name] : []))

      return { label, current: false, to: best.id, also, why: undefined }
    })

    return [{ name: key.name, options }]
  })
}

interface Missing {
  host: string
  key: Key
  label: string
  known: Key | undefined
  anchor: string
  all: readonly Node[]
  here: Node
}

/** The reason records give against a value beside this page's variant, or else that no configuration records the two together. */
function unrecorded(model: Model, { host, key, label, known, anchor, all, here }: Readonly<Missing>): Phrase {
  const wanted = all.flatMap((node) => listed(node)).find((path) => key.holds(path) && labelOf(model, path, listed(here)) === label)
  const kept = listed(here).filter((path) => known?.holds(path) === true)
  const found = wanted === undefined ? undefined : reasonAgainst(model, host, [...kept, wanted])

  return found === undefined ? [`No recorded ${anchor} with ${label}`] : reasoned(model, found)
}

export interface Changes {
  gained: Link[]
  lost: Link[]
}

/** What is recorded of one configuration and not of the other: parts, faults and whatever else its page lists. */
export function changes(model: Model, from: string, to: string): Changes {
  const listedOn = (id: string): Map<string, Link> => new Map(tables(model, id).flatMap(({ rows }) => rows.map(({ record }) => [record.link, record] as const)))
  const [before, after] = [listedOn(from), listedOn(to)]
  const only = (first: ReadonlyMap<string, Link>, second: ReadonlyMap<string, Link>): Link[] => [...first].flatMap(([link, record]) => (second.has(link) ? [] : [record]))

  return { gained: only(after, before), lost: only(before, after) }
}
