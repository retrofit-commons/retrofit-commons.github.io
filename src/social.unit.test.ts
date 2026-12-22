import assert from "node:assert/strict"
import { test } from "node:test"
import { cardSvg, pageUrl, siteUrl, socialTags, wrap } from "./social.ts"

void test("gives an index page its folder address and any other page one without an extension", () => {
  assert.equal(pageUrl("index.md"), `${siteUrl}/`)
  assert.equal(pageUrl("hosts/index.md"), `${siteUrl}/hosts/`)
  assert.equal(pageUrl("hosts/example-x1.md"), `${siteUrl}/hosts/example-x1`)
})

void test("describes the page it is on, with its own image", () => {
  const tags = socialTags({ relativePath: "documents.md", title: "Documents", description: "Manuals" })
  const content = (property: string): string | undefined => tags.find(([, attributes]) => attributes.property === property)?.[1].content

  assert.equal(content("og:title"), "Documents")
  assert.equal(content("og:url"), `${siteUrl}/documents`)
  assert.equal(content("og:image"), `${siteUrl}/og/documents.png`)
})

void test("wraps text and marks what it leaves out", () => {
  const text = "one two three"
  const firstTwo = "one two"
  const [wide, narrow, lines] = [firstTwo.length, "one".length, ["first", "second"].length]
  assert.deepEqual(wrap(text, wide, lines), [firstTwo, "three"])
  assert.deepEqual(wrap(text, narrow, lines), ["one", "two…"])
})

void test("keeps page text from being read as markup", () => {
  const svg = cardSvg({ title: "<image href=x>", description: "a & b" })
  assert.ok(!svg.includes("<image"))
  assert.ok(svg.includes("a &amp; b"))
})
