import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"
import { type TestContext, test } from "node:test"
import { navigation, pageModel, pages } from "./derive.ts"
import { loadModel } from "./model.ts"
import { boats, claim, has, item, relation, repository } from "./test-support.ts"

const skiff = "items/acme/skiff"
const files = {
  ...boats,
  "relations/fits.json": relation({ label: "fits", inverse: "takes", scope: "host", subject: "part", object: "host", roles: { part: { into: ["item"] }, host: { into: ["item"] } } }),
  "issues/smoke.json": { type: "issue", name: "Smoke", when: ["items/acme/m2"] },
  "issues/hum.json": { type: "issue", name: "Hum", when: { kind: "and", left: has("items/acme/radio"), right: has(skiff) } },
  "claims/radio.json": claim("fits", { part: "items/acme/radio", host: skiff }, { when: [`${skiff}/hull/short`] }),
}

const rows = (context: TestContext, id: string): string[] => pageModel(loadModel(repository(context, files)), id).tables.flatMap((table) => table.rows.map((row) => `${row.record.link} ${row.applies}`))

void test("an issue on a motor shows on every configuration that includes it", (context) => {
  assert.ok(rows(context, `${skiff}/hull/long`).includes("/issues/smoke yes"))
  assert.ok(!rows(context, `${skiff}/hull/short`).some((row) => row.startsWith("/issues/smoke")))
  assert.ok(rows(context, skiff).includes("/issues/smoke depends"))
})

void test("a claim is narrowed by its when and its host", (context) => {
  assert.ok(rows(context, `${skiff}/hull/short`).includes("/claims/radio yes"))
  assert.ok(!rows(context, `${skiff}/hull/long`).some((row) => row.startsWith("/claims/radio")))
})

void test("links run both ways", (context) => {
  const page = pageModel(loadModel(repository(context, files)), "items/acme/m2")
  assert.ok(page.tables.some((table) => table.rows.some((row) => row.record.link === "/issues/smoke")))
  assert.ok(page.links.some((group) => group.items.some((link) => link.link === `/${skiff}/configurations/long-new`)))
})

void test("every record, dimension value and configuration has a page at its path", (context) => {
  const built = pages(loadModel(repository(context, files)))
  for (const id of [skiff, `${skiff}/hull/short`, `${skiff}/configurations/short-old`, "claims/radio", "issues/hum"]) assert.ok(built.has(id), id)
})

void test("nests items by category, then manufacturer, then item", (context) => {
  const made = {
    ...files,
    "relations/made-by.json": relation({ field: "maker", groups: true, subject: "item", object: "maker", roles: { item: { into: ["item"] }, maker: { into: ["organisation"] } } }),
    "organisations/bee.json": { type: "organisation", name: "Bee" },
    "items/bee/horn.json": item("extra", "Horn", { maker: "organisations/bee" }),
  }
  const extras = navigation(loadModel(repository(context, made))).find(({ text }) => text === "Extra")
  assert.deepEqual(extras?.items?.map(({ text }) => text), ["Bee", "Maker not recorded"])
  assert.deepEqual(extras.items[0]?.items?.map(({ text }) => text), ["Horn"])
})

void test("every link on the repository's own pages goes to a page", () => {
  const built = pages(loadModel(fileURLToPath(new URL("..", import.meta.url))))
  for (const [id, page] of built) {
    const links = [...page.links.flatMap((group) => group.items), ...page.tables.flatMap((table) => table.rows.map((row) => row.record))]
    for (const { link } of links) assert.ok(built.has(link.slice(1)), `${id} links to ${link}`)
  }
})

void test("a configuration is named by what it is made of", (context) => {
  const built = pages(loadModel(repository(context, files)))
  assert.equal(built.get(`${skiff}/configurations/long-new`)?.title, "Skiff: Long, New, M2")
})

void test("configurations made of the same things are told apart by their slugs", (context) => {
  const twins = { ...files, "items/acme/skiff/index.json": item("boat", "Skiff", { hull: { long: { name: "Long" } }, configurations: { one: { of: [`${skiff}/hull/long`, "items/acme/m1"] }, two: { of: [`${skiff}/hull/long`, "items/acme/m1b"] } } }), "items/acme/m1b.json": item("motor", "M1"), "claims/radio.json": claim("fits", { part: "items/acme/radio", host: skiff }), "issues/hum.json": { type: "issue", name: "Hum", when: [skiff] } }
  const built = pages(loadModel(repository(context, twins)))
  assert.equal(built.get(`${skiff}/configurations/two`)?.title, "Skiff: Long, M1 (two)")
})

void test("every configuration of the repository has its own title", () => {
  const built = pages(loadModel(fileURLToPath(new URL("..", import.meta.url))))
  const titles = [...built.values()].filter((page) => page.recordType === "configuration").map((page) => page.title)
  assert.equal(new Set(titles).size, titles.length)
})
