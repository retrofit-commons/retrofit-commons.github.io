import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"

const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8")

// Without it Dark Reader repaints the site's own dark theme, and leaves controls drawn from variables in light colours.
void test("every page asks Dark Reader to leave it alone", () => {
  assert.match(layout, /<meta name="darkreader-lock" \/>/)
})

// A component whose stylesheet is left out renders without its layout and reports nothing.
void test("the stylesheet of every Mantine component in use is imported", () => {
  const app = new URL("../app/", import.meta.url)
  const styles = new URL("../node_modules/@mantine/core/styles/", import.meta.url)
  const used = new Set(
    readdirSync(app, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx") || file.endsWith(".ts"))
      .flatMap((file) => [...readFileSync(new URL(file, app), "utf8").matchAll(/import \{([^}]*)\} from "@mantine\/core"/g)])
      .flatMap(([, names = ""]) => names.split(",").map((name) => name.trim())),
  )
  const missing = [...used].filter((name) => existsSync(new URL(`${name}.css`, styles)) && !layout.includes(`"@mantine/core/styles/${name}.css"`))

  assert.ok(used.size > 0)
  assert.deepEqual(missing, [])
})
