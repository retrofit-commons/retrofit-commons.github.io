/**
 * Records the recalls that the United States National Highway Traffic Safety Administration lists for the mapped cars, from its complete recall files. A recall already recorded under its campaign number is left as it is.
 * Run as `node scripts/recalls/nhtsa.ts <FLAT_RCL file>...`, with the files of https://static.nhtsa.gov/odi/ffdd/rcl/ unzipped outside the repository.
 */
import { createReadStream, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { createInterface } from "node:readline"
import { carModels } from "./models.ts"

const folder = "data/items/mercedes-benz/recalls"
/** The columns of the files, in the order their description RCL.txt gives them. */
const column = { campaign: 1, make: 2, model: 3, year: 4, component: 6, received: 15, summary: 19, consequence: 20, remedy: 21 }

const files = process.argv.slice(2)
if (files.length === 0) throw new Error("usage: node scripts/recalls/nhtsa.ts <FLAT_RCL file>...")

interface Recall { columns: readonly string[], cars: Set<string>, models: Set<string>, years: Set<number>, caveats: Set<string> }
const found = new Map<string, Recall>()

const read = (line: string): void => {
  const columns = line.split("\t")
  const at = (name: keyof typeof column): string => columns[column[name]] ?? ""
  if (!at("make").startsWith("MERCEDES")) return
  const year = Number(at("year"))
  const cars = carModels.filter((each) => each.model.test(at("model")) && year >= each.from && (each.to === undefined || year <= each.to))
  if (cars.length === 0) return
  const recall = found.get(at("campaign")) ?? { columns, cars: new Set<string>(), models: new Set<string>(), years: new Set<number>(), caveats: new Set<string>() }
  for (const { car, caveat } of cars) {
    recall.cars.add(car)
    if (caveat !== undefined) recall.caveats.add(caveat)
  }
  recall.models.add(at("model").trim())
  recall.years.add(year)
  found.set(at("campaign"), recall)
}

await Promise.all(files.map(async (file) => new Promise<void>((resolve, reject) => {
  createInterface({ input: createReadStream(file, "latin1") }).on("line", read).on("close", resolve).on("error", reject)
})))

const recorded = new Set(globSync("data/**/*.json").flatMap((file) => [...readFileSync(file, "utf8").matchAll(/"code": "([0-9]{2}[VE][0-9]{6})"/gu)].map(([, code = ""]) => code)))
const retrieved = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
mkdirSync(folder, { recursive: true })
let written = 0

for (const [code, { columns, cars, models, years, caveats }] of found) {
  if (recorded.has(code)) continue
  const at = (name: keyof typeof column): string => (columns[column[name]] ?? "").trim()
  const [only, ...others] = [...cars].toSorted()
  if (only === undefined) throw new Error(`${code} is for no car`)
  const [, year = "", month = ""] = /^(\d{4})(\d\d)\d\d$/u.exec(at("received")) ?? []
  const sorted = [...years].toSorted((first, second) => first - second)
  const record = {
    $schema: "https://retrofit-commons.github.io/schema/issue.schema.json",
    authority: "organisations/national-highway-traffic-safety-administration",
    category: "recall",
    // Some of the oldest recalls have no summary.
    ...at("summary") === "" ? {} : { causes: [at("summary")] },
    code,
    ...at("consequence") === "" ? {} : { consequence: at("consequence") },
    date: `${year}-${month}`,
    evidence: "official",
    name: `${at("component").split(":").slice(0, 2).map((part) => part.trim()).join(": ").toLowerCase()} (US ${code})`,
    notes: [`United States recall; it does not by itself cover a car sold elsewhere. NHTSA lists it for ${[...models].toSorted().join(", ")}, model years ${sorted.join(", ")}. NHTSA names models and model years, not body codes.`, ...caveats].join(" "),
    ...at("remedy") === "" ? {} : { remedy: at("remedy") },
    sources: [{ retrieved, url: `https://api.nhtsa.gov/recalls/campaignNumber?campaignNumber=${code}` }],
    type: "issue",
    // Model years can bound one car only: ranges of two cars' measures would all have to hold.
    when: others.length === 0 ? [{ from: sorted[0], of: `${only}/model-year`, to: sorted.at(-1) }] : [only, ...others],
  }
  writeFileSync(`${folder}/us-${code.toLowerCase()}.json`, `${JSON.stringify(record, undefined, 2)}\n`)
  written += 1
}

const without = carModels.filter(({ car }) => ![...found.values()].some((recall) => recall.cars.has(car))).map(({ car }) => car)
console.log(`${String(found.size)} recalls listed, ${String(written)} recorded; none for ${without.join(", ")}`)
