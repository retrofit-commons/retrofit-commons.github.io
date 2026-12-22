import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"
import { test } from "node:test"
import { tables } from "./derive.ts"
import { hostData, hostsOf, revive } from "./host-data.ts"
import { loadModel } from "./model.ts"
import { groupsOf } from "./unit.ts"
import { changes, switcher } from "./siblings.ts"

void test("what a host's file holds gives the same tables as the whole model, on every page of the host", () => {
  const model = loadModel(fileURLToPath(new URL("..", import.meta.url)))
  assert.ok(hostsOf(model).length > 0)
  for (const host of hostsOf(model)) {
    const sent: unknown = JSON.parse(JSON.stringify(hostData(model, host)))
    const small = revive(sent)
    assert.ok(small.nodes.size < model.nodes.size)
    assert.deepEqual(groupsOf(small, host), groupsOf(model, host), host)
    const own = [...model.nodes.values()].filter((node) => node.owner === host)
    for (const id of [host, ...own.map((node) => node.id)]) assert.deepEqual(tables(small, id), tables(model, id), id)
    const configurations = own.filter((node) => node.type === "configuration").map((node) => node.id)
    for (const [index, id] of configurations.entries()) {
      assert.deepEqual(switcher(small, id), switcher(model, id), id)
      const next = configurations[index + 1]
      if (next !== undefined) assert.deepEqual(changes(small, id, next), changes(model, id, next), id)
    }
  }
})
