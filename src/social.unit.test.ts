import assert from "node:assert/strict"
import { test } from "node:test"
import { callToAction, cardPath, cardSvg, pageUrl, siteUrl, socialMetadata, wrap } from "./social.ts"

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

void test("asks the reader of a preview card to act, below the longest text", () => {
  const enoughToOverflow = 100
  const long = "word ".repeat(enoughToOverflow)
  const svg = cardSvg({ title: long, description: long })
  const baselines = [...svg.matchAll(/<text [^>]*y="([\d.]+)"/g)].map(([, y]) => Number(y))
  const buttonTop = Number(/<rect x="[^"]*" y="([\d.]+)"/.exec(svg)?.[1])
  const height = Number(/height="(\d+)"/.exec(svg)?.[1])

  assert.ok(svg.includes(callToAction))
  assert.ok(baselines.slice(0, -1).every((y) => y < buttonTop))
  assert.ok((baselines.at(-1) ?? 0) < height)
})

void test("keeps page text from being read as markup", () => {
  const svg = cardSvg({ title: "<image href=x>", description: "a & b" })
  assert.ok(!svg.includes("<image"))
  assert.ok(svg.includes("a &amp; b"))
})
