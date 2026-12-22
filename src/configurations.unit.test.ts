import assert from "node:assert/strict"
import { test } from "node:test"
import { unfitted } from "./configurations.ts"
import { loadModel } from "./model.ts"
import { boats, claim, item, relation, repository } from "./test-support.ts"

const skiff = "items/acme/skiff"
const files = {
  ...boats,
  "relations/fits.json": relation({ effect: { type: "places" }, scope: "host", subject: "part", object: "host", roles: { part: { into: ["item"] }, host: { into: ["item"] } } }),
  "relations/only.json": relation({ effect: { type: "only" }, scope: "host", subject: "thing", object: "host", roles: { thing: { into: ["item"] }, host: { into: ["item"] } } }),
  "relations/excludes.json": relation({ effect: { type: "excludes" }, subject: "first", object: "second", roles: { first: { into: ["item"] }, second: { into: ["item"] } } }),
  "items/acme/skiff/index.json": item("boat", "Skiff", {
    hull: { short: { name: "Short" }, long: { name: "Long" } },
    configurations: { "short-old": { of: [`${skiff}/hull/short`, "items/acme/m1"] }, "long-new": { of: [`${skiff}/hull/long`, "items/acme/m2"] } },
  }),
  "claims/radio.json": claim("fits", { part: "items/acme/radio", host: skiff }),
  "relations/recorded-on.json": relation({ field: "recordedFor", subject: "thing", object: "host", roles: { thing: { into: ["item"] }, host: { into: ["item"] } } }),
  "items/acme/pump.json": item("extra", "Pump", { recordedFor: skiff }),
  "claims/clash-1.json": claim("excludes", { first: "items/acme/pump", second: "items/acme/m1" }),
  "claims/clash-2.json": claim("excludes", { first: "items/acme/pump", second: "items/acme/m2" }),
}

void test("a thing that no recorded configuration can have is reported, and one that some can is not", (context) => {
  assert.deepEqual(unfitted(loadModel(repository(context, files))), [{ host: skiff, thing: "items/acme/pump" }])
})
