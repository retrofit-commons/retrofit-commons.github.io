import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

// Without it Dark Reader repaints the site's own dark theme, and leaves controls drawn from variables in light colours.
void test("every page asks Dark Reader to leave it alone", () => {
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8")

  assert.match(layout, /<meta name="darkreader-lock" \/>/)
})
