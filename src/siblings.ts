import { listed, positionsTaken } from "./exclusion.ts"
import { configuredPositions, type Link, type Phrase } from "./fits.ts"
import { labelOf } from "./label.ts"
import type { Model, Node } from "./model.ts"
import { onlyOfItsTime } from "./periods.ts"
import { reasonAgainst } from "./unit.ts"
import { reasoned, ruledOut, tables } from "./derive.ts"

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

/** Whether the dates of what a configuration is made of leave only one value of a dimension, so that there is nothing to ask. */
function settledByDates(model: Model, configuration: Node, { key }: Readonly<Key>): boolean {
  const values = [...model.nodes.values()].filter((node) => node.owner === configuration.owner && node.type === "dimension")
  const same = values.filter((node) => node.dimension === key)
  const made = values.filter((node) => node.dimension !== key && listed(configuration).includes(node.id))

  return onlyOfItsTime(same, made) !== undefined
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
    if (seen.length < 2 || settledByDates(model, here, key)) return []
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
  /** Records of both, worded differently on each. */
  reworded: { record: Link; here: string; there: string }[]
  /** Things that can be had on one and not the other, apart from the parts the configurations are made of. */
  newlyPossible: Link[]
  newlyRuledOut: Link[]
}

const asText = (phrased: Phrase): string => phrased.map((part) => (typeof part === "string" ? part : part.text)).join("")

const missingFrom = (first: ReadonlyMap<string, Link>, second: ReadonlyMap<string, Link>): Link[] => [...first].flatMap(([link, record]) => (second.has(link) ? [] : [record]))

/** What is recorded of one configuration and not of the other, or otherwise: parts, faults, where they fit, and what cannot be had. */
export function changes(model: Model, from: string, to: string): Changes {
  const listedOn = (id: string): Map<string, { record: Link; fits: string }> => new Map(tables(model, id).flatMap(({ rows }) => rows.map(({ record, fits }) => [record.link, { record, fits: asText(fits) }] as const)))
  const made = configuredPositions(model, model.nodes.get(from)?.owner ?? "")
  const ruled = (id: string): Map<string, Link> =>
    new Map(ruledOut(model, id).flatMap(({ things }) => things.filter(({ link }) => positionsTaken(model, link.slice(1)).every((position) => !made.has(position))).map((thing) => [thing.link, thing] as const)))
  const [before, after] = [listedOn(from), listedOn(to)]
  const records = (entries: typeof before): Map<string, Link> => new Map([...entries].map(([link, { record }]) => [link, record]))
  const [here, there] = [ruled(from), ruled(to)]
  const reworded = [...before].flatMap(([link, { record, fits }]) => {
    const other = after.get(link)

    return other === undefined || other.fits === fits ? [] : [{ record, here: fits, there: other.fits }]
  })

  return { gained: missingFrom(records(after), records(before)), lost: missingFrom(records(before), records(after)), reworded, newlyPossible: missingFrom(here, there), newlyRuledOut: missingFrom(there, here) }
}
