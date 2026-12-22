import assert from "node:assert/strict"
import { test } from "node:test"
import { carried, savedUnits } from "./unit-address.ts"

const at = (path: string): URL => new URL(path, "https://example.com")
const host = "items/acme/skiff"

void test("choices go with a link within the host, and name the host outside it", () => {
  const from = at(`/${host}?hull=short&options=500&claims.sort=record`)
  assert.equal(carried(from, at(`/${host}/hull/short`), host).search, "?hull=short&options=500")
  assert.equal(carried(from, at("/items/acme/radio"), host).search, `?hull=short&options=500&of=${encodeURIComponent(host)}`)
})

void test("a page that carries another's choices passes them on, and the host's own pages drop its name", () => {
  const from = at(`/items/acme/radio?options=500&of=${host}`)
  assert.equal(carried(from, at(`/${host}`), undefined).search, "?options=500")
  assert.equal(carried(at("/items/acme/radio?sort=record"), at(`/${host}`), undefined).search, "")
})

void test("only saved units of this site are read", () => {
  assert.deepEqual(savedUnits('[{"name":"Mine","address":"/items/acme/skiff?hull=short"},{"name":"x","address":"https://example.com"},3]'), [{ name: "Mine", address: "/items/acme/skiff?hull=short" }])
  assert.deepEqual(savedUnits(null), [])
})
