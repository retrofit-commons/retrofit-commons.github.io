import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, globSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs"
import { basename, join } from "node:path"
import { generateSW } from "workbox-build"
import { headProblems } from "../src/head-check.ts"

const out = "out"
/** A list of every record grows with the records, so the worker takes files far larger than its default. */
const mebibyte = 1_048_576
const largestMebibytes = 20

// The root pages were once folders, so their addresses also answer with a slash at the end.
for (const file of globSync("*.html", { cwd: out })) {
  const name = file.slice(0, -".html".length)
  if (name === "index" || name === "404" || name === "_not-found") continue
  mkdirSync(join(out, name), { recursive: true })
  copyFileSync(join(out, file), join(out, name, "index.html"))
}

// What Next writes for moving between pages without loading them. Every link here loads its page, so nothing asks for these.
for (const file of globSync("**/*.txt", { cwd: out })) {
  if (basename(file).startsWith("__next") || basename(file) === "index.txt" || existsSync(join(out, file.replace(/\.txt$/, ".html")))) rmSync(join(out, file))
}
// Its page is the 404 page, which GitHub Pages reads from 404.html.
rmSync(join(out, "_not-found.html"), { force: true })
rmSync(join(out, "_not-found"), { recursive: true, force: true })

// An outline and tabs are built from a page's data and its headings are drawn from the same data: what they list must be headings of the page, in its order.
const matches = (text: string, pattern: Readonly<RegExp>): string[] => [...text.matchAll(pattern)].map((match) => match[1] ?? "")
for (const file of globSync("**/*.html", { cwd: out })) {
  const page = readFileSync(join(out, file), "utf8")
  // The hosted documents are served as they are, and are not pages of the site.
  const problems = file.startsWith("files/") ? [] : headProblems(page, (path) => existsSync(join(out, path)))
  if (problems.length > 0) throw new Error(`${file}: ${problems.join("; ")}`)
  const article = /<article[^>]*>[\s\S]*<\/article>/.exec(page)?.[0] ?? ""
  const sections = matches(article, /<h2[^>]* id="([^"]*)"/g)
  const nav = /<nav[^>]*aria-label="On this page"[^>]*>[\s\S]*?<\/nav>/.exec(page)?.[0]
  // The outline lists the sections of the hand-written text, which come first.
  const outlined = matches(nav ?? "", /href="#([^"]*)"/g)
  if (outlined.join(" ") !== sections.slice(0, outlined.length).join(" ")) throw new Error(`${file}: the outline lists "${outlined.join(" ")}" but the page has "${sections.join(" ")}"`)
  const tabs = matches(article, /data-section="([^"]*)"/g)
  if (tabs.join(" ") !== sections.filter((section) => tabs.includes(section)).join(" ")) throw new Error(`${file}: the tabs list "${tabs.join(" ")}" but the page has "${sections.join(" ")}"`)
}

execFileSync("pagefind", ["--site", out], { stdio: "inherit" })

/* The worker copies the app and the list pages up front, and any other page once it has been read: copying every page would cost each visitor the whole site.
   There is no fallback page: it would answer a link to a hosted document or a schema with the home page. */
const { count, size, warnings } = await generateSW({
  globDirectory: out,
  // "*.html" is the pages at the root, which are the home page and the lists.
  globPatterns: ["*.html", "_next/**/*.{js,css,woff2}", "icons/*.{png,svg}","manifest.webmanifest", "pagefind/pagefind*.{js,pagefind}", "pagefind/pagefind-entry.json", "pagefind/wasm.*.pagefind", "pagefind/*.pf_meta"],
  globIgnores: ["pagefind/pagefind-{ui,modular-ui,component}*"],
  runtimeCaching: [
    // The network first, so that a page in reach is never stale.
    { urlPattern: ({ request }: { request: Request }) => request.mode === "navigate", handler: "NetworkFirst", options: { cacheName: "pages", matchOptions: { ignoreSearch: true } } },
    // What a host's pages work their tables out from, fresh where the network is in reach.
    { urlPattern: ({ url }: { url: URL }) => url.pathname.startsWith("/units/"), handler: "NetworkFirst", options: { cacheName: "units" } },
    // Pagefind names these files by their content.
    { urlPattern: /\/pagefind\/(index|fragment)\//, handler: "CacheFirst", options: { cacheName: "search" } },
  ],
  swDest: join(out, "sw.js"),
  mode: "production",
  sourcemap: false,
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  // A table's filters, and Pagefind's cache marks, are query strings on a file that is already held.
  ignoreURLParametersMatching: [/./],
  // Next names these files by their content.
  dontCacheBustURLsMatching: /^_next\/static\//,
  maximumFileSizeToCacheInBytes: largestMebibytes * mebibyte,
})
if (warnings.length > 0) throw new Error(warnings.join("\n"))
console.log(`offline: ${String(count)} files, ${String(size)} bytes`)

/* GitHub Pages publishes a site of at most 1 GB, and a build past it may be refused without warning. */
const publishedLimit = 1_000_000_000
const published = globSync("**/*", { cwd: out, withFileTypes: true }).reduce((bytes, entry) => bytes + (entry.isFile() ? statSync(join(entry.parentPath, entry.name)).size : 0), 0)
console.log(`published: ${String(published)} of ${String(publishedLimit)} bytes`)
if (published > publishedLimit) throw new Error(`the built site is ${String(published)} bytes, over GitHub Pages' limit of ${String(publishedLimit)}`)
