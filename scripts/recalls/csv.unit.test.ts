import assert from "node:assert/strict"
import { test } from "node:test"
import { rowsOf } from "./csv.ts"

void test("quoted fields keep their commas, quotes and line breaks, and blank lines are no row", () => {
  assert.deepEqual(rowsOf("a,b,c\r\n\"x, y\",\"say \"\"no\"\"\",\"two\nlines\"\r\n,,\n\n"), [["a", "b", "c"], ["x, y", "say \"no\"", "two\nlines"], ["", "", ""]])
})
