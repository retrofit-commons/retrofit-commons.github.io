import assert from "node:assert/strict"
import { test } from "node:test"
import { headProblems } from "./head-check.ts"
import { documentTitle, headlines, titleLimit } from "./headline.ts"
import { site } from "./site.ts"
import { siteName } from "./social.ts"

const long = "a".repeat(titleLimit + 1)
const icon = '<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml"/>'
const present = (): boolean => true

void test("every page's titles fit, and pages with different titles keep different ones", () => {
  const routes = [...site(new URL("..", import.meta.url).pathname).routes.values()]
  const before = new Set(routes.map(({ title }) => title))
  const after = new Set(routes.map(({ headline }) => documentTitle(headline, siteName)))

  assert.deepEqual([...after].filter((title) => title.length > titleLimit), [])
  assert.equal(after.size, before.size)
})

void test("tells apart long titles that differ only at the end, or only in the middle", () => {
  const start = "word ".repeat(titleLimit)
  const titles = [`${start}saloon`, `${start}estate`, `${start}same ${start}`, `${start}else ${start}`]
  const found = [...headlines(titles).values()]

  assert.equal(new Set(found).size, titles.length)
  assert.ok(found.every((title) => title.length <= titleLimit))
  assert.ok(found.some((title) => title.endsWith("estate")))
})

void test("names the site only where the title still fits", () => {
  assert.equal(documentTitle("Resources", siteName), `Resources | ${siteName}`)
  assert.equal(documentTitle(siteName, siteName), siteName)
  assert.equal(documentTitle("a".repeat(titleLimit), siteName), "a".repeat(titleLimit))
})

void test("reports a long title of any sort, and a missing favicon", () => {
  assert.deepEqual(headProblems(`<title>Short</title>${icon}`, present), [])
  for (const tag of [`<title>${long}</title>`, `<title>Short</title><meta property="og:title" content="${long}"/>`, `<title>Short</title><meta name="twitter:title" content="${long}"/>`]) {
    assert.equal(headProblems(`${tag}${icon}`, present).length, 1)
  }
  assert.equal(headProblems("<title>Short</title>", present).length, 1)
  assert.equal(headProblems(`<title>Short</title>${icon}`, () => false).length, 1)
})
