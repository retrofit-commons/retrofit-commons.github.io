import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { loadModel } from "./model.ts"
import { type Files, item, repository } from "./test-support.ts"

const data = join(import.meta.dirname, "..", "data")

/** The repository's own kinds and relationships, with a maker and nothing else recorded. */
function declared(): Files {
  const vocabulary = ["kinds", "relations"].flatMap((folder) => readdirSync(join(data, folder)).map((name): [string, string] => [`${folder}/${name}`, readFileSync(join(data, folder, name), "utf8")]))

  return { ...Object.fromEntries(vocabulary), "organisations/acme.json": { type: "organisation", name: "Acme" } }
}

const made = { maker: "organisations/acme", sources: ["https://example.com/a"] }

void test("a variant or phase whose source gives no start date is recorded without one", (context) => {
  const car = item("car", "Roadster", { ...made, variant: { r20: { name: "R 20" } }, phase: { late: { name: "Late" } } })
  assert.ok(loadModel(repository(context, { ...declared(), "items/acme/roadster.json": car })).nodes.has("items/acme/roadster/variant/r20"))
})

void test("an aftermarket head unit, interface or cable needs no maker, since a seller's listing often names none", (context) => {
  for (const kind of ["head-unit", "interface", "cable"]) {
    const part = item(kind, "Screen", { sources: ["https://example.com/a"] })
    assert.ok(loadModel(repository(context, { ...declared(), "items/sold/screen.json": part })).records.has("items/sold/screen"), kind)
  }
})

void test("an engine still needs its maker", (context) => {
  const engine = item("engine", "E1", { sources: ["https://example.com/a"] })
  assert.throws(() => loadModel(repository(context, { ...declared(), "items/acme/e1.json": engine })), /made-by needs at least 1/)
})

void test("a mechanical part, such as a pump, is recorded and claimed to fit a car", (context) => {
  const files = {
    ...declared(),
    "items/acme/roadster.json": item("car", "Roadster", made),
    "items/acme/pump.json": item("part", "Roof pump", { sources: ["https://example.com/a"], partNumbers: ["AC-1"] }),
    "items/acme/pump/fits.json": { type: "claim", relation: "relations/fits", roles: { part: "items/acme/pump", host: "items/acme/roadster" }, result: "works", evidence: "vendor-claim", sources: ["https://example.com/a"] },
  }
  assert.ok(loadModel(repository(context, files)).records.has("items/acme/pump/fits"))
})

void test("a configuration naming no body may list an engine that only some bodies had", (context) => {
  const car = item("car", "Roadster", { ...made, configurationsPartial: true, body: { saloon: { name: "Saloon" }, coupe: { name: "Coupe" } }, configurations: { base: { of: ["items/acme/e1"] } } })
  const files = {
    ...declared(),
    "items/acme/roadster.json": car,
    "items/acme/e1.json": item("engine", "E1", made),
    "items/acme/e1/only.json": { type: "claim", relation: "relations/available-only-with", roles: { thing: "items/acme/e1", host: "items/acme/roadster" }, when: ["items/acme/roadster/body/saloon"], evidence: "documented", sources: ["https://example.com/a"] },
  }
  assert.ok(loadModel(repository(context, files)).records.has("items/acme/e1/only"))
})
