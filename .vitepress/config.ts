import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { defineConfig } from "vitepress"
import { z } from "zod"
import { documentSchema, fitmentSchema, partSchema } from "../src/schema.ts"

const repository = "https://github.com/retrofit-commons/retrofit-commons.github.io"

export default defineConfig({
  title: "Retrofit Commons",
  description: "Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment",
  lang: "en-GB",
  srcExclude: ["AGENTS.md", "CLAUDE.md"],
  rewrites: {
    "README.md": "index.md",
    ":section/README.md": ":section/index.md",
    "hosts/:make/README.md": "hosts/:make/index.md",
    "hosts/:make/:model/README.md": "hosts/:make/:model/index.md",
  },
  themeConfig: {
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
    for (const [name, schema] of Object.entries({ part: partSchema, fitment: fitmentSchema, document: documentSchema })) {
      writeFileSync(join(directory, `${name}.schema.json`), JSON.stringify(z.toJSONSchema(schema), null, 2))
    }
  },
})
