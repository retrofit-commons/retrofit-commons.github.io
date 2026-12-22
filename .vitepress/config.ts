import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { withPwa } from "@vite-pwa/vitepress"
import sharp from "sharp"
import { defineConfig } from "vitepress"
import { navigation } from "../src/derive.ts"
import { jsonSchemas } from "../src/json-schema.ts"
import { loadModel } from "../src/model.ts"
import { iconSvg, icons, manifest, touchIcon } from "../src/pwa.ts"
import type { Release } from "../src/release.ts"
import { cardPath, cardSvg, siteName, socialTags } from "../src/social.ts"
import { pagesIn, writtenSections } from "../src/written.ts"

const root = fileURLToPath(new URL("..", import.meta.url))
const repository = "https://github.com/retrofit-commons/retrofit-commons.github.io"

const model = loadModel(root)

/** The records by kind and maker, closed until opened, then the hand-written sections. */
function sidebar(): { text: string; collapsed?: boolean; items: object[] }[] {
  const closed = (items: ReturnType<typeof navigation>): object[] => items.map((item) => (item.items === undefined ? item : { ...item, collapsed: true, items: closed(item.items) }))
  const written = writtenSections.map((section) => ({ text: section.charAt(0).toUpperCase() + section.slice(1), items: pagesIn(root, section) }))

  return [{ text: "Items", items: closed(navigation(model)) }, ...written].filter((group) => group.items.length > 0)
}

/** The newest release tag reachable from the commit being built, or null before the first release. */
function latestRelease(): Release | null {
  const format = "%(refname:short) %(creatordate:iso-strict)"
  const line = execFileSync("git", ["for-each-ref", "--merged=HEAD", "--sort=-v:refname", "--count=1", `--format=${format}`, "refs/tags/v*"], { cwd: root, encoding: "utf8" }).trim()
  const [tag, date] = line.split(" ")

  return tag === undefined || date === undefined ? null : { tag, date }
}

const config = defineConfig({
  vite: { define: { __RELEASE__: JSON.stringify(latestRelease()) } },
  title: siteName,
  description: "Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment",
  lang: "en-GB",
  // GitHub Pages serves "page.html" at "/page", so links need no extension.
  cleanUrls: true,
  srcExclude: ["AGENTS.md", "CLAUDE.md"],
  head: [["link", { rel: "apple-touch-icon", href: `/${touchIcon.file}` }]],
  // Makes the site installable and readable offline. A new version takes over without asking.
  pwa: {
    registerType: "autoUpdate",
    manifest: { ...manifest, icons: [...manifest.icons] },
    /* Link preview images and hosted documents are too heavy to copy to every visitor.
       No fallback page: it would answer a link to a hosted document or a schema with the home page. */
    workbox: { globPatterns: ["**/*.{html,js,css,json,woff2,svg,png}"], globIgnores: ["og/**", "files/**"], navigateFallback: null },
  },
  rewrites: {
    // The lists of records sit beside the folders their pages are built into.
    ...Object.fromEntries(["items", "issues", "resources", "organisations"].map((section) => [`${section}.md`, `${section}/index.md`])),
    // A guide is served at its record's path, not under data/.
    ...Object.fromEntries([...model.documents].map(([id, file]) => [file, `${id}.md`])),
    "README.md": "index.md",
    ":section/README.md": ":section/index.md",
    ":section/:project/README.md": ":section/:project/index.md",
  },
  // A record's page has no heading VitePress can read its title from.
  transformPageData({ params }) {
    const title: unknown = params?.title

    return typeof title === "string" ? { title } : {}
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
    sidebar: sidebar(),
    nav: [
      { text: "Items", link: "/items/" },
      { text: "Compatibility", link: "/compatibility" },
      {
        text: "Reference",
        items: [
          { text: "Issues", link: "/issues/" },
          { text: "Resources", link: "/resources/" },
          { text: "Organisations", link: "/organisations/" },
        ],
      },
      { text: "Systems", link: "/systems/" },
      { text: "Hardware", link: "/hardware/" },
      { text: "Software", link: "/software/" },
      { text: "Contributing", link: "/CONTRIBUTING" },
    ],
    search: { provider: "local" },
    socialLinks: [{ icon: "github", link: repository }],
    editLink: { pattern: `${repository}/edit/main/:path` },
  },
  // Publishes the schemas that record files name in "$schema".
  async buildEnd({ outDir }) {
    // Drawn here, before the service worker is generated, so that it caches them.
    mkdirSync(join(outDir, "icons"), { recursive: true })
    await Promise.all([...icons, touchIcon].map(async ({ file, size }) => sharp(Buffer.from(iconSvg)).resize(size, size).png().toFile(join(outDir, file))))
    for (const [file, schema] of jsonSchemas(model)) {
      const path = join(outDir, "schema", file)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, JSON.stringify(schema, null, 2))
    }
  },
})

export default withPwa(config)
