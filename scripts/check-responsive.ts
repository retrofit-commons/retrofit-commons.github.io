import { createReadStream, existsSync, statSync } from "node:fs"
import { createServer, type Server } from "node:http"
import { extname, join } from "node:path"
import { AxeBuilder } from "@axe-core/playwright"
import { type Browser, chromium, type Page } from "playwright-core"
import { site } from "../src/site.ts"

/* Reads the built site in a real browser at phone to desktop widths, in both colour schemes, and fails on what a reader would meet: a page wider than the screen, a control too small to tap or out of the keyboard's reach, and a serious accessibility violation. */

const out = "out"
/** The narrowest phone still in use, a usual phone, a tablet upright and a laptop. */
const phone = 320
const largePhone = 390
const tablet = 768
const laptop = 1280
const widths = [phone, largePhone, tablet, laptop] as const
const schemes = ["light", "dark"] as const
const height = 900
/** The smallest target WCAG 2.2 allows, in CSS pixels (success criterion 2.5.8). */
const smallestTarget = 24
const notFound = 404
const ok = 200
/** As much of a control's name as tells it apart in a report. */
const named = 40

const types: Readonly<Record<string, string>> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json" }

/** The file GitHub Pages answers an address with. */
function fileAt(path: string): string | undefined {
  const at = join(out, path)

  return [`${at}.html`, at, join(at, "index.html")].find((file) => existsSync(file) && statSync(file).isFile())
}

async function serve(): Promise<{ server: Server; origin: string }> {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname)
    const found = fileAt(path)
    const file = found ?? join(out, "404.html")
    response.writeHead(found === undefined ? notFound : ok, { "content-type": types[extname(file)] ?? "application/octet-stream" })
    createReadStream(file).pipe(response)
  })
  await new Promise<void>((resolve) => { server.listen(0, () => { resolve() }) })
  const address = server.address()
  if (address === null || typeof address === "string") throw new Error("the server has no port")

  return { server, origin: `http://localhost:${String(address.port)}` }
}

/** One page of each sort the site draws, the first of each, so that every template is read. */
function samples(): string[] {
  const { model, routes } = site()
  const bySort = new Map<string, string>()
  for (const { path, content } of routes.values()) {
    let sort: string = content.type
    if (content.type === "record") {
      const node = model.nodes.get(content.id)
      const host = node?.owner === undefined && model.kinds.get(node?.kind ?? "")?.host === true
      sort = `${node?.type ?? ""}${host ? " host" : ""}`
    }
    if (content.type === "written") sort = content.records === undefined ? `written ${content.section === undefined ? "page" : "section"}` : `list of ${content.records}`
    if (!bySort.has(sort)) bySort.set(sort, path)
  }

  return [...bySort.values(), "/no-such-page"]
}

/** What is wrong with the page as it stands, on a screen of `screen` pixels. */
async function problems(page: Page, screen: number): Promise<string[]> {
  const found = await page.evaluate(
    ({ width, smallest, longest }: Readonly<{ width: number; smallest: number; longest: number }>) => {
      const wrong: string[] = []
      const wide = document.documentElement.scrollWidth
      if (wide > width || window.innerWidth > width) wrong.push(`is ${String(Math.max(wide, window.innerWidth))}px wide`)
      const controls = document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [role=button], [role=tab], [role=checkbox], [role=switch]")
      for (const control of controls) {
        const style = getComputedStyle(control)
        if (style.visibility === "hidden" || control.closest("[inert], [aria-hidden=true]") !== null) continue
        // A tick box is tapped by its label as well.
        const target = control instanceof HTMLInputElement && control.labels?.[0] !== undefined && ["checkbox", "radio"].includes(control.type) ? control.labels[0] : control
        const box = target.getBoundingClientRect()
        // What is drawn a pixel square is there for a screen reader and the keyboard, not to be tapped.
        if (box.width <= 1 || box.height <= 1) continue
        const name = `${control.tagName.toLowerCase()} "${(control.getAttribute("aria-label") ?? control.textContent).trim().slice(0, longest)}"`
        // A link within a sentence is the height of its line, which WCAG excepts.
        const inline = style.display === "inline" && [...(control.parentElement?.childNodes ?? [])].some((node) => node !== control && (node.textContent ?? "").trim() !== "")
        if (!inline && (box.width < smallest || box.height < smallest)) wrong.push(`has a ${String(Math.round(box.width))} by ${String(Math.round(box.height))} target: ${name}`)
        // In a set of tabs or choices one is reached by Tab and the rest by the arrow keys.
        const set = control.closest("[role=tablist], [role=radiogroup]")
        const reachable = control.tabIndex >= 0 || [...(set?.querySelectorAll<HTMLElement>("*") ?? [])].some((each) => each.tabIndex >= 0)
        if (!reachable && !control.hasAttribute("disabled")) wrong.push(`cannot be reached by keyboard: ${name}`)
      }
      for (const element of document.querySelectorAll<HTMLElement>("[onclick]")) if (element.tabIndex < 0) wrong.push(`has a click handler out of the keyboard's reach: ${element.tagName}`)

      return wrong
    },
    { width: screen, smallest: smallestTarget, longest: named },
  )
  const { violations } = await new AxeBuilder({ page }).analyze()

  return [...new Set(found), ...violations.filter(({ impact }) => impact === "serious" || impact === "critical").map(({ id, nodes }) => `breaks ${id} at ${nodes[0]?.html.slice(0, named) ?? ""} (${nodes[0]?.failureSummary?.split("\n").at(-1)?.trim() ?? ""})`)]
}

/** The states a page can be put into that change what is on it: the menu, search, and a choice in the unit bar. */
async function* states(page: Page, path: string): AsyncGenerator<string> {
  yield path
  const menu = page.getByRole("button", { name: "Menu" })
  if (await menu.isVisible()) {
    await menu.click()
    yield `${path} with the menu open`
    await menu.click()
  }
  const chip = page.locator("main .mantine-Chip-label").first()
  if (await chip.isVisible()) {
    await chip.click()
    yield `${path} with a choice made`
  }
  if (path === "/") {
    await page.getByRole("button", { name: "Search" }).click()
    await page.getByRole("searchbox", { name: "Search the site" }).fill("engine")
    await page.getByRole("dialog").locator("a").first().waitFor()
    yield `${path} with search results`
  }
}

/** Runs `task` on each in turn, not at once: many pages at once would starve a small runner. */
async function inTurn<T>(items: readonly T[], task: (item: T) => Promise<void>): Promise<void> {
  await items.reduce(async (before, item) => {
    await before
    await task(item)
  }, Promise.resolve())
}

async function read(browser: Readonly<Browser>, origin: string): Promise<{ wrong: string[]; looked: number }> {
  const wrong: string[] = []
  let looked = 0
  const screens = widths.flatMap((width) => schemes.map((colorScheme) => ({ width, colorScheme })))
  await inTurn(screens, async ({ width, colorScheme }) => {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme, serviceWorkers: "block" })
    const page = await context.newPage()
    await inTurn(samples(), async (path) => {
      await page.goto(`${origin}${path}`, { waitUntil: "networkidle" })
      // A state changes the page the next is read from, so each is read before the next is made.
      for await (const state of states(page, path)) {
        looked += 1
        wrong.push(...(await problems(page, width)).map((problem) => `${state} at ${String(width)}px ${colorScheme} ${problem}`))
      }
    })
    await context.close()
  })

  return { wrong, looked }
}

const { server, origin } = await serve()
const browser = await chromium.launch({ channel: "chrome" })
const { wrong, looked } = await read(browser, origin)
await browser.close()
server.close()
if (wrong.length > 0) {
  console.error(wrong.join("\n"))
  throw new Error(`${String(wrong.length)} responsive and accessibility problems`)
}
console.log(`Read ${String(looked)} states of ${String(samples().length)} pages: no problems.`)
