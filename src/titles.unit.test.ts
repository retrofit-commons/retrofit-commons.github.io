import assert from "node:assert/strict"
import { test } from "node:test"
import { pageHeading } from "./derive.ts"
import { loadModel } from "./model.ts"
import { site } from "./site.ts"
import { cardSvg, siteName } from "./social.ts"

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

void test("every page's preview image shows its whole title", () => {
  const cut = [...site().routes.values()].filter((route) => {
    const drawn = [...cardSvg(route).matchAll(/font-weight="bold"[^>]*>([^<]*)</g)].map(([, line]) => line).join(" ").replaceAll("\u00a0", " ")

    return drawn !== route.title.replace(": ", " ").trim().replace(/\s+/g, " ").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
  })

  assert.deepEqual(cut.map(({ title }) => title), [])
})

// The preview image names the site above the title, so a description naming it says it twice.
void test("no page's description repeats the site's name", () => {
  const repeating = [...site().routes.values()].filter(({ description }) => description.includes(siteName))

  assert.deepEqual(repeating.map(({ path }) => path), [])
})
