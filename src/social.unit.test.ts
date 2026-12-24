import assert from "node:assert/strict"
import { test } from "node:test"
import { cardOwner, cardPath, cardSvg, pageUrl, siteUrl, socialMetadata, wrap } from "./social.ts"

void test("addresses a page and its preview image by its path", () => {
  assert.equal(pageUrl("/"), `${siteUrl}/`)
  assert.equal(pageUrl("/items/acme/skiff"), `${siteUrl}/items/acme/skiff`)
  assert.equal(cardPath("/"), "og/index.png")
  assert.equal(cardPath("/systems/wiring"), "og/systems/wiring.png")
})

void test("describes the page it is on, with its own image", () => {
  const { openGraph, twitter } = socialMetadata({ path: "/resources", title: "Resources", description: "Manuals" })

  assert.equal(openGraph.title, "Resources")
  assert.equal(openGraph.url, `${siteUrl}/resources`)
  assert.equal(openGraph.images[0]?.url, `${siteUrl}/og/resources.png`)
  assert.equal(twitter.card, "summary_large_image")
})

void test("wraps text and marks what it leaves out", () => {
  const text = "one two three"
  const firstTwo = "one two"
  const [wide, narrow, lines] = [firstTwo.length, "one".length, ["first", "second"].length]
  assert.deepEqual(wrap(text, wide, lines), [firstTwo, "three"])
  assert.deepEqual(wrap(text, narrow, lines), ["one", "two…"])
})

void test("keeps the longest text inside the preview image", () => {
  const longTitle = 10
  const enoughToOverflow = 100
  const svg = cardSvg({ title: "word ".repeat(longTitle), description: "word ".repeat(enoughToOverflow) })
  const baselines = [...svg.matchAll(/<text [^>]*y="([\d.]+)"/g)].map(([, y]) => Number(y))
  const height = Number(/height="(\d+)"/.exec(svg)?.[1])

  assert.ok(baselines.every((y) => y < height))
})

void test("keeps page text from being read as markup", () => {
  const svg = cardSvg({ title: "<image href=x>", description: "a & b" })
  assert.ok(!svg.includes("<image"))
  assert.ok(svg.includes("a &amp; b"))
})

void test("a page deeper than a record shares the preview image of the nearest page above it, or a list above that", () => {
  const routes = new Map(["/", "/items", "/items/acme/roadster", "/items/acme/roadster/variant/r20", "/items/acme/engines/e1", "/systems/wiring"].map((path) => [path, { path, title: path, description: "" }]))
  const owner = (path: string): string | undefined => {
    const page = routes.get(path)

    return page === undefined ? undefined : cardOwner(routes, page).path
  }
  assert.deepEqual(["/", "/items/acme/roadster", "/items/acme/roadster/variant/r20", "/items/acme/engines/e1", "/systems/wiring"].map(owner), ["/", "/items/acme/roadster", "/items/acme/roadster", "/items", "/systems/wiring"])
})
