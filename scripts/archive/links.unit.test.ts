import assert from "node:assert/strict"
import { test } from "node:test"
import { linksOf, totalRows } from "./links.ts"

const path = "/marsClassic/en/instance"
const site = `https://mercedes-benz-publicarchive.com${path}`
const anchor = (href: string, label = "") => `<a class="x" href="${href}">${label}</a>`

void test("the variants of one page are one page", () => {
  const html = anchor(`${path}/ko/A.xhtml?oid=5&amp;ls=abc&amp;rs=2`) + anchor(`${path}/ko/A.xhtml?oid=5`)
  assert.deepEqual(linksOf(html), [{ kind: "page", key: "5", url: `${site}/ko/A.xhtml?oid=5` }])
})

void test("a listing keeps its relation and drops how it is displayed", () => {
  const html = anchor(`${path}/ko/A.xhtml?relId=1002&amp;resultInfoTypeId=2155&amp;viewType=list&amp;oid=5#toRelation`, "Models 28")
  assert.deepEqual(linksOf(html), [{ kind: "page", key: "5-1002-2155", url: `${site}/ko/A.xhtml?oid=5&relId=1002&resultInfoTypeId=2155` }])
})

for (const label of ["Pictures 186", "Videos 3", "YouTube Videos 1", "Audios 2", "Documents 77"]) {
  void test(`the ${label} tab is media in every link to it`, () => {
    const href = `${path}/ko/A.xhtml?oid=5&relId=1001&resultInfoTypeId=1`
    const links = linksOf(anchor(href) + anchor(href, `<i></i>${label}`) + anchor(`${href}&styleId=2`))
    assert.deepEqual(links.map((link) => link.kind), ["media-listing"])
  })
}

void test("an object of another type is listed, not a page", () => {
  assert.deepEqual(linksOf(anchor(`${path}/picture/P.xhtml?oid=9&rs=1`)), [{ kind: "other", key: "picture-9", url: `${site}/picture/P.xhtml?oid=9`, type: "picture" }])
})

void test("other languages, other sites and addresses without an object are ignored", () => {
  const html = anchor("/marsClassic/de/instance/ko/A.xhtml?oid=5") + anchor(`https://example.com${path}/ko/A.xhtml?oid=5`) + anchor("pub/terms_en.xhtml") + anchor("#main")
  assert.deepEqual(linksOf(html), [])
})

void test("the listing's row count is read", () => {
  const rows = 28
  assert.equal(totalRows(`totalRow : "${String(rows)}", }`), rows)
  assert.equal(totalRows("<p></p>"), undefined)
})
