import assert from "node:assert/strict"
import { test } from "node:test"
import { createQueue, foundUnder } from "./queue.ts"

const manifest = (entries: readonly [string, string, string][]) => new Map(entries.map(([key, from, slug]) => [key, { from, url: `https://example.com/${slug}.xhtml?oid=${key}` }]))

void test("vehicle index pages come first, then vehicles newest first, then everything else", () => {
  const pages = manifest([
    ["4146", "section", "cars"],
    ["326", "section", "events"],
    ["old", "4146", "R-1933---1934"],
    ["index", "4146", "since-1946"],
    ["new", "index", "R-2009---2013"],
    ["model", "old", "R-20"],
    ["single", "4146", "R-wagon-1889"],
    ["story", "326", "story-2020---2021"],
  ])
  const queue = createQueue(pages)
  for (const key of ["story", "single", "old", "model", "new", "index"]) queue.add(key)
  assert.equal(queue.size(), pages.size - 2)
  assert.deepEqual(Array.from({ length: queue.size() + 1 }, queue.next), ["index", "new", "old", "model", "single", "story", undefined])
})

void test("a page not in the manifest is an error", () => {
  assert.throws(() => {
    createQueue(manifest([])).add("x")
  }, /x is not in the manifest/u)
})

void test("a page is under a root however many pages lie between them", () => {
  const pages = manifest([["1", "section", "a"], ["a", "1", "b"], ["b", "a", "c"]])
  assert.deepEqual(["1", "a", "b"].map((key) => foundUnder(pages, key, new Set(["a"]))), [false, true, true])
})
