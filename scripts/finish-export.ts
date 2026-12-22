import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, globSync, mkdirSync, rmSync } from "node:fs"
import { basename, join } from "node:path"
import { generateSW } from "workbox-build"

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

execFileSync("pagefind", ["--site", out], { stdio: "inherit" })

/* The worker keeps every page for offline reading. There is no fallback page: it would answer a link to a hosted document or a schema with the home page.
   Link preview images and hosted documents are too heavy to copy to every visitor. */
const { count, size, warnings } = await generateSW({
  globDirectory: out,
  globPatterns: ["**/*.{html,js,css,json,woff2,svg,png,webmanifest,pagefind,pf_meta,pf_index,pf_fragment}"],
  globIgnores: ["og/**", "files/**", "pagefind/pagefind-{ui,modular-ui,component}*"],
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
