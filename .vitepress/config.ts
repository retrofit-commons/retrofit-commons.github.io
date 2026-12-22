import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vitepress"
import { z } from "zod"
import { loadData } from "../src/data.ts"
import { sidebar } from "../src/pages.ts"
import { documentSchema, fitmentSchema, hostSchema, partSchema } from "../src/schema.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repository = "https://github.com/retrofit-commons/retrofit-commons.github.io"

export default defineConfig({
  title: "Retrofit Commons",
  description: "Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment",
  lang: "en-GB",
  srcExclude: ["AGENTS.md", "CLAUDE.md"],
  rewrites: {
    "README.md": "index.md",
    ":section/README.md": ":section/index.md",
    ":section/:project/README.md": ":section/:project/index.md",
  },
  // A generated host page has no heading VitePress can read its title from.
  transformPageData({ params }) {
    const name: unknown = params?.["name"]
    return typeof name === "string" ? { title: name } : {}
  },
  themeConfig: {
    sidebar: sidebar(root, loadData(root).hosts),
    nav: [
      { text: "Hosts", link: "/hosts/" },
      { text: "Systems", link: "/systems/" },
      { text: "Compatibility", link: "/compatibility" },
      { text: "Documents", link: "/documents" },
      { text: "Hardware", link: "/hardware/" },
      { text: "Software", link: "/software/" },
      { text: "Contributing", link: "/CONTRIBUTING" },
    ],
    search: { provider: "local" },
    socialLinks: [{ icon: "github", link: repository }],
    editLink: { pattern: `${repository}/edit/main/:path` },
  },
  // Publishes the schemas that record files name in "$schema".
  buildEnd({ outDir }) {
    const directory = join(outDir, "schema")
    mkdirSync(directory, { recursive: true })
    for (const [name, schema] of Object.entries({ host: hostSchema, part: partSchema, fitment: fitmentSchema, document: documentSchema })) {
      writeFileSync(join(directory, `${name}.schema.json`), JSON.stringify(z.toJSONSchema(schema), null, 2))
    }
  },
})
