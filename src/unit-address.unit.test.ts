import assert from "node:assert/strict"
import { test } from "node:test"
import { carried, savedUnits } from "./unit-address.ts"

const at = (path: string): URL => new URL(path, "https://example.com")
const host = "items/acme/skiff"
const keys = ["hull", "options"]

void test("choices go with a link within the host, and name the host outside it", () => {
  const from = at(`/${host}?hull=short&options=500&claims.sort=record&vin=ABC123`)
  assert.equal(carried(from, at(`/${host}/hull/short`), { host, keys }).search, "?hull=short&options=500")
  assert.equal(carried(from, at("/items/acme/radio"), { host, keys }).search, `?hull=short&options=500&of=${encodeURIComponent(host)}`)
})

void test("a page that carries another's choices passes them on, and the host's own pages drop its name", () => {
  const from = at(`/items/acme/radio?options=500&of=${host}`)
  assert.equal(carried(from, at(`/${host}`), { host: undefined, keys }).search, "?options=500")
  assert.equal(carried(at("/items/acme/radio?sort=record"), at(`/${host}`), { host: undefined, keys }).search, "")
})

void test("only saved units of this site are read", () => {
  assert.deepEqual(savedUnits('[{"name":"Mine","address":"/items/acme/skiff?hull=short"},{"name":"x","address":"https://example.com"},3]'), [{ name: "Mine", address: "/items/acme/skiff?hull=short" }])
  assert.deepEqual(savedUnits(null), [])
})

void test("leaving a host takes what the page is of; staying does not", () => {
  const from = at(`/${host}/hull/short?options=500`)
  assert.equal(carried(from, at("/items/acme/radio"), { host, keys, own: "hull=short" }).search, `?hull=short&options=500&of=${encodeURIComponent(host)}`)
  assert.equal(carried(from, at(`/${host}/hull/long`), { host, keys, own: "hull=short" }).search, "?options=500")
})

void test("how the tables are viewed goes with a link within the host, and no further", () => {
  const from = at(`/${host}/hull/short?view.as=stacked&view.hide=issues&view.tab=limits`)
  assert.equal(carried(from, at(`/${host}/hull/long`), { host, keys }).search, "?view.as=stacked&view.hide=issues&view.tab=limits")
  assert.equal(carried(from, at("/items/acme/radio"), { host, keys }).search, "")
})
