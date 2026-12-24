import assert from "node:assert/strict"
import { test } from "node:test"
import { crumbsOf, propertiesOf, textOf, titleOf } from "./properties.ts"

const property = (name: string, label: string, value: string) => `<li class="property ${name}"><span class="property-label">${label}<span class="hidden">: </span></span><div class="property-value">${value}</div></li>`
const tab = (number: number, name: string) => `<a class="nav-link" data-bs-toggle="tab" href="#INFOTYPE-PKWPKW-TECH-DATAPKW-GROUP3${String(number)}">${name}</a>`

void test("a field is read with its code, label and text", () => {
  assert.deepEqual(propertiesOf(property("PKW_BAUREIHE", "Type", "123.456 <br/> &quot;Acme&quot; &lt;x&gt; &#233;")), [{ code: "PKW_BAUREIHE", block: "", label: "Type", value: "123.456 \"Acme\" <x> é" }])
})

void test("a repeated field takes the name of its block", () => {
  const code = (number: number) => `PKW_TECH_DATA_PKW_GROUP3[${String(number)}]_PKW_KUPPLUNG`
  const html = tab(1, "Manual") + tab(2, "Automatic") + property(code(1), "Clutch", "dry") + property(code(2), "Clutch", "converter")
  assert.deepEqual(propertiesOf(html).map(({ code: name, block, value }) => [name, block, value]), [
    ["PKW_TECH_DATA_PKW_GROUP3_PKW_KUPPLUNG", "Manual", "dry"],
    ["PKW_TECH_DATA_PKW_GROUP3_PKW_KUPPLUNG", "Automatic", "converter"],
  ])
})

void test("a repeated field with no tab keeps its number, so blocks stay apart", () => {
  assert.equal(propertiesOf(property("X_TECH_DATA_X_GROUP1[2]_A", "A", "b"))[0]?.block, "2")
})

void test("the title and the trail of pages are read", () => {
  const crumb = (oid: number, name: string) => `<li class="breadcrumb-item "><a href="/x.xhtml?oid=${String(oid)}">${name}</a> </li>`
  const html = `${crumb(1, "Cars")}${crumb(2, "Roadster")}<h1>R <b>20</b></h1>`
  assert.equal(titleOf(html), "R 20")
  assert.deepEqual(crumbsOf(html), [{ oid: "1", name: "Cars" }, { oid: "2", name: "Roadster" }])
  assert.equal(titleOf("<p></p>"), undefined)
  assert.equal(textOf("a&amp;b 15&deg;"), "a&b 15°")
  assert.throws(() => textOf("&unknown;"), /unknown character reference/u)
})

void test("a fact in a list, which has no label, is read by its code", () => {
  const item = (code: string, value: string) => `<li class="property "> <div class="value property-value ${code} "> <div style="x">${value}\n </div> </div> </li>`
  const found = propertiesOf(item("EVT_DATUM", "12 - 21 January 2030") + item("EVT_BESCHREIBUNG", "Something <b>happens</b>"))
  assert.deepEqual(found.map(({ code, label, value }) => [code, label, value]), [["EVT_DATUM", "", "12 - 21 January 2030"], ["EVT_BESCHREIBUNG", "", "Something happens"]])
})
