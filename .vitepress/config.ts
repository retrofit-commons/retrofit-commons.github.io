import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"
import { defineConfig } from "vitepress"
import { z } from "zod"
import { loadData } from "../src/data.ts"
import { sidebar } from "../src/pages.ts"
import type { Release } from "../src/release.ts"
import { documentSchema, fitmentSchema, hostSchema, partSchema } from "../src/schema.ts"
import { cardPath, cardSvg, siteName, socialTags } from "../src/social.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repository = "https://github.com/retrofit-commons/retrofit-commons.github.io"

/** The newest release tag reachable from the commit being built, or null before the first release. */
function latestRelease(): Release | null {
  const format = "%(refname:short) %(creatordate:iso-strict)"
  const line = execFileSync("git", ["for-each-ref", "--merged=HEAD", "--sort=-v:refname", "--count=1", `--format=${format}`, "refs/tags/v*"], { cwd: root, encoding: "utf8" }).trim()
  const [tag, date] = line.split(" ")

  return tag === undefined || date === undefined ? null : { tag, date }
}

export default defineConfig({
  vite: { define: { __RELEASE__: JSON.stringify(latestRelease()) } },
  title: siteName,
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
    const name: unknown = params?.name

    return typeof name === "string" ? { title: name } : {}
  },
  // Tags each page and draws its preview image into the build output.
  async transformHead({ pageData, description, siteConfig }) {
    if (pageData.isNotFound === true) return []
    const page = { relativePath: pageData.relativePath, title: pageData.title === "" ? siteName : pageData.title, description }
    const image = join(siteConfig.outDir, cardPath(page.relativePath))
    mkdirSync(dirname(image), { recursive: true })
    await sharp(Buffer.from(cardSvg(page))).png().toFile(image)

    return socialTags(page)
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
