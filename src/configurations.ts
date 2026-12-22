import { conflict } from "./exclusion.ts"
import type { Model } from "./model.ts"
import { decider, isHost, worlds } from "./when.ts"

/** A thing recorded on a host that none of the host's recorded configurations can have. */
export interface Unfitted {
  host: string
  thing: string
}

/**
 * Everything recorded on a host that no recorded fixed configuration of it can have.
 * Each thing is solved against each configuration on its own, so the work grows with their product and not with the number of mixes of things.
 * A host with no configurations recorded has nothing to fit, and reports nothing.
 */
export function unfitted(model: Model): Unfitted[] {
  const configurations = Map.groupBy(
    [...model.nodes.values()].filter((node) => node.type === "configuration"),
    (node) => node.owner ?? "",
  )
  const decide = decider(model)
  const item = (id: string): boolean => model.nodes.get(id)?.type === "item"
  const host = (id: string): boolean => item(id) && isHost(model, id)
  // A thing is recorded on a host when one statement names both.
  const recorded = new Map<string, Set<string>>()
  for (const { roles } of model.edges) {
    const named = Object.values(roles).flat()
    for (const thing of named.filter((id) => item(id) && !host(id))) for (const on of named.filter((id) => host(id))) recorded.set(thing, (recorded.get(thing) ?? new Set()).add(on))
  }

  return [...recorded].flatMap(([thing, hosts]) =>
    [...hosts].flatMap((on) => {
      const made = configurations.get(on) ?? []
      const fitted = made.some(({ id }) => worlds(model, id).some((world) => world.has.has(thing) || world.either.has(thing) || conflict(model, world, [thing], { decide }) === undefined))

      return made.length === 0 || fitted ? [] : [{ host: on, thing }]
    }),
  )
}
