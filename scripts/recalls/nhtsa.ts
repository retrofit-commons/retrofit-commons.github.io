/**
 * Records the recalls that the United States National Highway Traffic Safety Administration lists for the mapped cars. A recall already recorded under its campaign number is left as it is. Run as `node scripts/recalls/nhtsa.ts`.
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { setTimeout as sleep } from "node:timers/promises"
import { z } from "zod"
import { carModels } from "./models.ts"

const api = "https://api.nhtsa.gov"
const make = "mercedes-benz"
const firstModelYear = 2003
const pauseMilliseconds = 500
const folder = "data/items/mercedes-benz/recalls"

const modelList = z.object({ results: z.array(z.object({ model: z.string() })) })
const recallList = z.object({
  results: z.array(z.object({
    NHTSACampaignNumber: z.string(),
    Component: z.string(),
    Summary: z.string(),
    Consequence: z.string(),
    Remedy: z.string(),
    ReportReceivedDate: z.string(),
  })),
})
const noneListed = z.object({ Count: z.literal(0), results: z.array(z.never()) })
type Recall = z.infer<typeof recallList>["results"][number]

const get = async (path: string): Promise<unknown> => {
  await sleep(pauseMilliseconds)
  const response = await fetch(`${api}${path}`, { headers: { "User-Agent": "generic-client" } })
  const body: unknown = await response.json()
  // The database answers a model with no recalls with status 400 and an empty list.
  if (!response.ok && !noneListed.safeParse(body).success) throw new Error(`${path}: status ${String(response.status)}`)

  return body
}

const found = new Map<string, { recall: Recall, cars: Set<string>, models: Set<string>, years: Set<number>, urls: Set<string> }>()
const thisYear = new Date().getFullYear()
const years = Array.from({ length: thisYear + 2 - firstModelYear }, (_value, index) => firstModelYear + index)

/** Adds what one model of one model year was recalled for. */
const readModel = async ({ year, model, cars }: { year: number, model: string, cars: readonly string[] }) => {
  const path = `/recalls/recallsByVehicle?make=${make}&model=${encodeURIComponent(model)}&modelYear=${String(year)}`
  for (const recall of recallList.parse(await get(path)).results) {
    const entry = found.get(recall.NHTSACampaignNumber) ?? { recall, cars: new Set<string>(), models: new Set<string>(), years: new Set<number>(), urls: new Set<string>() }
    for (const car of cars) entry.cars.add(car)
    entry.models.add(model)
    entry.years.add(year)
    entry.urls.add(`${api}${path}`)
    found.set(recall.NHTSACampaignNumber, entry)
  }
}

/** The models of a model year that are mapped to a car. */
const mappedModels = async (year: number) => {
  const { results } = modelList.parse(await get(`/products/vehicle/models?modelYear=${String(year)}&make=${make}&issueType=r`))

  return [...new Set(results.map((each) => each.model))].flatMap((model) => {
    const cars = carModels.filter((each) => each.model.test(model) && year >= each.from && (each.to === undefined || year <= each.to)).map(({ car }) => car)

    return cars.length === 0 ? [] : [{ year, model, cars }]
  })
}

/** Runs the tasks one after another, so that the database gets one request at a time. */
const inTurn = async <Item, Result>(items: readonly Item[], task: (item: Item) => Promise<Result>): Promise<Result[]> => items.reduce<Promise<Result[]>>(async (done, item) => [...await done, await task(item)], Promise.resolve([]))

await inTurn((await inTurn(years, mappedModels)).flat(), readModel)

const recorded = new Set(globSync("data/**/*.json").flatMap((file) => [...readFileSync(file, "utf8").matchAll(/"code": "([0-9]{2}[VE][0-9]{6})"/gu)].map(([, code = ""]) => code)))
const retrieved = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
mkdirSync(folder, { recursive: true })
let written = 0

for (const [code, { recall, cars, models, years: modelYears, urls }] of found) {
  if (recorded.has(code)) continue
  const [only, ...others] = [...cars].toSorted()
  if (only === undefined) throw new Error(`${code} is for no car`)
  const [, month = "", year = ""] = /^\d\d\/(\d\d)\/(\d{4})$/u.exec(recall.ReportReceivedDate) ?? []
  const record = {
    $schema: "https://retrofit-commons.github.io/schema/issue.schema.json",
    authority: "organisations/national-highway-traffic-safety-administration",
    category: "recall",
    causes: [recall.Summary.trim()],
    code,
    consequence: recall.Consequence.trim(),
    date: `${year}-${month}`,
    evidence: "official",
    name: `${recall.Component.split(":").slice(0, 2).join(": ").toLowerCase()} (US ${code})`,
    notes: `United States recall; it does not by itself cover a car sold elsewhere. NHTSA lists it for ${[...models].toSorted().join(", ")}, model years ${[...modelYears].toSorted((first, second) => first - second).join(", ")}. NHTSA names models and model years, not body codes.`,
    remedy: recall.Remedy.trim(),
    sources: [...urls].toSorted().map((url) => ({ retrieved, url })),
    type: "issue",
    // Model years can bound one car only: ranges of two cars' measures would all have to hold.
    when: others.length === 0 ? [{ from: Math.min(...modelYears), of: `${only}/model-year`, to: Math.max(...modelYears) }] : [only, ...others],
  }
  writeFileSync(`${folder}/us-${code.toLowerCase()}.json`, `${JSON.stringify(record, undefined, 2)}\n`)
  written += 1
}

console.log(`${String(found.size)} recalls listed, ${String(written)} recorded`)
