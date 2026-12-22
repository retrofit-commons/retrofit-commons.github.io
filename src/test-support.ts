import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { TestContext } from "node:test"

/** Files under `data/`, by path. A string is written as it is, anything else as JSON. */
export type Files = Record<string, unknown>

export function repository(context: TestContext, files: Files): string {
  const root = mkdtempSync(join(tmpdir(), "retrofit-"))
  context.after(() => { rmSync(root, { recursive: true }); })
  for (const [path, content] of Object.entries(files)) {
    const file = join(root, "data", path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content))
  }

  return root
}

/** A path leaf of a predicate: true when the thing at `path` is present. */
export const has = (path: string): object => ({ kind: "compare", op: "eq", left: { kind: "reference", key: path }, right: { kind: "booleanLiteral", value: true } })

export const relation = (definition: object): object => ({ type: "relation", label: "relates to", inverse: "related from", ...definition })

export const claim = (name: string, roles: Record<string, string | string[]>, extra: object = {}): object => ({ type: "claim", relation: `relations/${name}`, roles, ...extra })

export const binary = (from: readonly string[], to: readonly string[]): object => ({ subject: "from", object: "to", roles: { from: { into: from }, to: { into: to } } })

export const item = (kind: string, name: string, extra: object = {}): object => ({ type: "item", kind: `kinds/${kind}`, name, ...extra })

/** A vocabulary nothing in the code knows about: boats, the motors they come with, and extras. */
export const vocabulary: Files = {
  "kinds/boat.json": {
    type: "kind",
    name: "Boat",
    host: true,
    positions: { motor: { name: "Motor", holds: 1 } },
    dimensions: { hull: { name: "Hull" }, era: { name: "Era", fields: { from: { type: "year", required: true } } } },
    configuration: { fields: { from: { type: "year" } } },
  },
  "kinds/motor.json": { type: "kind", name: "Motor", occupies: ["motor"] },
  "kinds/extra.json": { type: "kind", name: "Extra" },
  "kinds/widget.json": { type: "kind", name: "Widget", sourced: true, fields: { watts: { type: "integer", required: true } } },
  "relations/configured-with.json": relation({ field: "configurations.*.of", ...binary(["configuration"], ["dimension", "item"]) }),
  "relations/applies-to.json": relation({ field: "when", inherited: true, ...binary(["claim", "issue", "resource", "note"], ["item", "dimension"]) }),
}

export const boats: Files = {
  ...vocabulary,
  "items/acme/skiff/index.json": item("boat", "Skiff", {
    hull: { short: { name: "Short" }, long: { name: "Long" } },
    era: { old: { name: "Old", from: 1990 }, new: { name: "New", from: 2000 } },
    configurations: {
      "short-old": { of: ["items/acme/skiff/hull/short", "items/acme/skiff/era/old", "items/acme/m1"] },
      "long-new": { of: ["items/acme/skiff/hull/long", "items/acme/skiff/era/new", "items/acme/m2"] },
    },
  }),
  "items/acme/m1.json": item("motor", "M1"),
  "items/acme/m2.json": item("motor", "M2"),
  "items/acme/radio.json": item("extra", "Radio"),
  "items/acme/pump.json": item("extra", "Pump"),
}
