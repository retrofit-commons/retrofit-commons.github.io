import { z } from "zod"
import { variations } from "./definitions.ts"
import type { Model } from "./model.ts"

const placeholder = /\{([A-Za-z0-9]+)\}/g

/** The fields a kind's label is built from. */
export function labelFields(label: string): string[] {
  return [...label.matchAll(placeholder)].flatMap(([, field]) => (field === undefined ? [] : [field]))
}

/** A field's value as a word; a disputed or missing one gives none. */
const word = z.union([z.string(), z.number()])

/** The label its kind builds for an item, as it is where `has` is had too, or nothing where a field of the label is not recorded. */
function built(model: Model, id: string, has: readonly string[]): string | undefined {
  const node = model.nodes.get(id)
  const label = model.kinds.get(node?.kind ?? "")?.label
  if (node?.type !== "item" || label === undefined) return undefined
  const changes = variations.optional().parse(node.data.variations) ?? []
  const data = changes.filter(({ when }) => when.every((path) => has.includes(path))).reduce<Record<string, unknown>>((made, { fields }) => ({ ...made, ...fields }), node.data)
  const found = labelFields(label).map((field) => word.safeParse(data[field]))
  if (!found.every((each) => each.success)) return undefined
  let at = 0

  return label.replaceAll(placeholder, () => String(found[at++]?.data))
}

/** What to call a thing where it is one of several parts, such as a gearbox of a car: its kind's label, or else its name. */
export function labelOf(model: Model, id: string, has: readonly string[] = []): string {
  return built(model, id, has) ?? model.nodes.get(id)?.name ?? id
}

/** The items whose kind has a label that they lack a field of. */
export function unlabelled(model: Model): string[] {
  return [...model.records.values()].flatMap((record) => (record.type === "item" && model.kinds.get(record.kind ?? "")?.label !== undefined && built(model, record.id, []) === undefined ? [record.id] : []))
}

/** Labels for things shown together: those that read the same also carry their names. */
export function labelsOf(model: Model, ids: readonly string[], has: readonly string[] = []): Map<string, string> {
  const labels = ids.map((id) => [id, labelOf(model, id, has)] as const)
  const shared = new Set(labels.map(([, label]) => label).filter((label, index, all) => all.indexOf(label) !== index))

  return new Map(labels.map(([id, label]) => [id, shared.has(label) && model.nodes.get(id)?.name !== label ? `${label} (${model.nodes.get(id)?.name ?? id})` : label]))
}
