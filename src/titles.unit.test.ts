import assert from "node:assert/strict"
import { test } from "node:test"
import { pageHeading } from "./derive.ts"
import { loadModel } from "./model.ts"

const model = loadModel(new URL("..", import.meta.url).pathname)
const titleOf = (id: string): string => pageHeading(model, id).title

void test("no two values of a host's dimensions have the same title", () => {
  const titles = [...model.nodes.values()].filter(({ type }) => type === "dimension").map(({ id }) => titleOf(id))

  assert.deepEqual(titles.filter((title, at) => titles.indexOf(title) !== at), [])
})

// A chassis code alone does not tell a reader which is the estate.
void test("values of one name that differ in another dimension are told apart by it", () => {
  assert.match(titleOf("items/mercedes-benz/e-class-211/variant/e-55-amg-211-076"), /\(Saloon/)
  assert.match(titleOf("items/mercedes-benz/e-class-211/variant/e-55-amg-211-276"), /\(Estate/)
})
