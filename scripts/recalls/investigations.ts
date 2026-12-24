/**
 * Records the defect investigations that the United States National Highway Traffic Safety Administration has opened on recorded cars, and a note for each mapped car it has opened none on.
 * Run as `node scripts/recalls/investigations.ts <FLAT_INV.txt>`, with the file of https://static.nhtsa.gov/odi/ffdd/inv/ unzipped outside the repository.
 */
import { createReadStream, mkdirSync, writeFileSync } from "node:fs"
import { createInterface } from "node:readline"
import { carModels } from "./models.ts"

const folder = "data/items/mercedes-benz/faults"
const file = "https://static.nhtsa.gov/odi/ffdd/inv/FLAT_INV.zip"
/** The columns of the file, in the order its description INV.txt gives them. */
const column = { id: 0, make: 1, model: 2, year: 3, component: 4, opened: 6, closed: 7, recall: 8, subject: 9, summary: 10 }

const [path] = process.argv.slice(2)
if (path === undefined) throw new Error("usage: node scripts/recalls/investigations.ts <FLAT_INV.txt>")

interface Investigation { columns: readonly string[], cars: Set<string>, models: Set<string>, years: Set<number> }
const found = new Map<string, Investigation>()

const read = (line: string): void => {
  const columns = line.split("\t")
  const at = (name: keyof typeof column): string => (columns[column[name]] ?? "").trim()
  if (!at("make").startsWith("MERCEDES")) return
  const year = Number(at("year"))
  const cars = carModels.filter((each) => each.model.test(at("model")) && year >= each.from && (each.to === undefined || year <= each.to))
  if (cars.length === 0) return
  const investigation = found.get(at("id")) ?? { columns, cars: new Set<string>(), models: new Set<string>(), years: new Set<number>() }
  for (const { car } of cars) investigation.cars.add(car)
  investigation.models.add(at("model"))
  investigation.years.add(year)
  found.set(at("id"), investigation)
}

await new Promise<void>((resolve, reject) => {
  createInterface({ input: createReadStream(path, "latin1") }).on("line", read).on("close", resolve).on("error", reject)
})

const retrieved = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
const monthOf = (date: string): string => date.replace(/^(\d{4})(\d\d)\d\d$/u, "$1-$2")
const write = (name: string, record: unknown): void => { writeFileSync(`${folder}/${name}.json`, `${JSON.stringify(record, undefined, 2)}\n`); }
mkdirSync(folder, { recursive: true })

for (const [id, { columns, cars, models, years }] of found) {
  const at = (name: keyof typeof column): string => (columns[column[name]] ?? "").trim()
  const [only, ...others] = [...cars].toSorted()
  if (only === undefined) throw new Error(`${id} is for no car`)
  const sorted = [...years].toSorted((first, second) => first - second)
  const closed = at("closed") === "" ? "It was open when the file was read." : `It was closed in ${monthOf(at("closed"))}.`
  write(`us-${id.toLowerCase()}`, {
    $schema: "https://retrofit-commons.github.io/schema/issue.schema.json",
    category: "fault",
    ...at("summary") === "" ? {} : { causes: [at("summary")] },
    date: monthOf(at("opened")),
    evidence: "official",
    name: `Investigation: ${at("subject").toLowerCase()} (US ${id})`,
    notes: `A defect investigation by the US National Highway Traffic Safety Administration, which is not by itself a finding of a defect. ${closed} ${at("recall") === "" ? "" : `It names recall ${at("recall")}. `}NHTSA lists it for ${[...models].toSorted().join(", ")}, model years ${sorted.join(", ")}.`,
    sources: [{ retrieved, url: file }],
    type: "issue",
    when: others.length === 0 ? [{ from: sorted[0], of: `${only}/model-year`, to: sorted.at(-1) }] : [only, ...others],
  })
}

const without = [...new Set(carModels.map(({ car }) => car))].filter((car) => ![...found.values()].some((each) => each.cars.has(car)))
for (const car of without) {
  const name = car.split("/").at(-1)
  if (name === undefined) throw new Error(`${car} has no name`)
  write(`none-${name}`, {
    $schema: "https://retrofit-commons.github.io/schema/note.schema.json",
    date: retrieved,
    name: "No United States defect investigation found",
    noteType: "empty-search",
    sources: [{ retrieved, url: file }],
    text: "No model name in the National Highway Traffic Safety Administration's file of defect investigations identifies this car. Other countries' investigations have not been searched.",
    type: "note",
    when: [car],
  })
}

console.log(`${String(found.size)} investigations recorded; none for ${String(without.length)} cars`)
