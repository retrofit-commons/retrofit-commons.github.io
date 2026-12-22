import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"
import { test } from "node:test"
import { tables } from "./derive.ts"
import { hostData, hostsOf, revive } from "./host-data.ts"
import { loadModel } from "./model.ts"

void test("what a host's file holds gives the same tables as the whole model, on every page of the host", () => {
  const model = loadModel(fileURLToPath(new URL("..", import.meta.url)))
  assert.ok(hostsOf(model).length > 0)
  for (const host of hostsOf(model)) {
    const sent: unknown = JSON.parse(JSON.stringify(hostData(model, host)))
    const small = revive(sent)
    assert.ok(small.nodes.size < model.nodes.size)
    for (const id of [host, ...[...model.nodes.values()].flatMap((node) => (node.owner === host ? [node.id] : []))]) assert.deepEqual(tables(small, id), tables(model, id), id)
  }
})
