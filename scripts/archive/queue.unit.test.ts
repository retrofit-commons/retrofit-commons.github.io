import assert from "node:assert/strict"
import { test } from "node:test"
import { createQueue, foundUnder } from "./queue.ts"

const order = (entries: readonly [string, string][]): (string | undefined)[] => {
  const queue = createQueue(new Map(entries.map(([key, from]) => [key, { from }])))
  for (const [key, from] of entries) {
    if (from !== "section") queue.add(key)
  }
  assert.equal(queue.size(), entries.filter(([, from]) => from !== "section").length)

  return Array.from({ length: queue.size() + 1 }, queue.next)
}

void test("sections take turns, however much each holds", () => {
  assert.deepEqual(order([["1", "section"], ["2", "section"], ["10", "1"], ["11", "1"], ["12", "10"], ["20", "2"]]), ["10", "20", "11", "12", undefined])
})

void test("within a section, the way to the models alternates with everything else", () => {
  const entries: [string, string][] = [["1", "section"], ["a", "1"], ["b", "1"], ["9-1002-2155", "1"], ["90", "9-1002-2155"], ["7-1003-257", "1"]]
  assert.deepEqual(order(entries), ["a", "9-1002-2155", "b", "90", "7-1003-257", undefined])
})

void test("a page asked for, its tabs and what they link to come before anything else", () => {
  const manifest = new Map([["1", { from: "section" }], ["a", { from: "1" }], ["9", { from: "1" }], ["9-1002-2155", { from: "9" }], ["90", { from: "9-1002-2155" }]])
  const queue = createQueue(manifest, new Set(["9"]))
  for (const key of ["a", "9", "9-1002-2155", "90"]) queue.add(key)
  assert.deepEqual(Array.from({ length: queue.size() }, queue.next), ["9", "9-1002-2155", "90", "a"])
})

void test("a page is under a root however many pages lie between them", () => {
  const manifest = new Map([["1", { from: "section" }], ["a", { from: "1" }], ["b", { from: "a" }]])
  assert.deepEqual(["1", "a", "b"].map((key) => foundUnder(manifest, key, new Set(["a"]))), [false, true, true])
})
