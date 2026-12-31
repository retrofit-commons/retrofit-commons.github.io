/**
 * Records the recalls that the Netherlands vehicle authority RDW publishes for recorded cars and commercial vehicles. RDW names the model line and no model year or body code, so each recall is placed on the vehicles of that line in production in the years up to its publication.
 * Run as `node scripts/recalls/rdw.ts <mu2x-mu5e.json> <j9yg-7rg9.json>`, with the Mercedes-Benz rows of https://opendata.rdw.nl/resource/mu2x-mu5e.json and the actions of https://opendata.rdw.nl/resource/j9yg-7rg9.json kept outside the repository.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { z } from "zod"
import { families } from "./families.ts"

const folder = "data/items/mercedes-benz/recalls"
/** How long before a recall is published a vehicle it names may have been built. */
const yearsBefore = 6

const [typesPath, actionsPath] = process.argv.slice(2)
if (typesPath === undefined || actionsPath === undefined) throw new Error("usage: node scripts/recalls/rdw.ts <types.json> <actions.json>")

const read = <Row>(path: string, row: Readonly<z.ZodType<Row>>): Row[] => z.array(row).parse(JSON.parse(readFileSync(path, "utf8")))
const types = read(typesPath, z.looseObject({ referentiecode_rdw: z.string(), type: z.string().optional() }))
const actions = read(actionsPath, z.looseObject({ referentiecode_rdw: z.string(), publicatiedatum_rdw: z.string().optional(), categorie_defect: z.string().optional(), omschrijving_defect: z.string().optional(), totaal_aantal_voertuigen_terugroepactie: z.string().optional() }))

/** What RDW's defect categories cover, after the class of vehicle they begin with. */
const categories: Readonly<Record<string, string>> = {
  "algemene bouwwijze": "General construction",
  "assen, wielen, velgen, banden": "Axles, wheels, rims and tyres",
  "carrosserie (beschermingsmiddelen inzittenden)": "Occupant protection",
  "carrosserie (deuren, motorkap, laadkleppen)": "Doors, bonnet and tailgates",
  "carrosserie (diverse)": "Body",
  "carrosserie (ruiten, ruitenwissers, ruitensproeiers)": "Windows, wipers and washers",
  "carrosserie (zitplaatsen)": "Seats",
  diversen: "Other",
  "elektrische installatie": "Electrical system",
  krachtoverbrenging: "Drivetrain",
  "lichten, lichtsignalen en retroreflectie": "Lights and reflectors",
  "motor inclusief brandstof-, smeer- en koelsysteem": "Engine, fuel, lubrication and cooling",
  ophanging: "Suspension",
  reminrichting: "Brakes",
  stuurinrichting: "Steering",
  "verbinding tussen motorvoertuig en aanhangwagen": "Trailer coupling",
}

const named = Map.groupBy(types, (row) => row.referentiecode_rdw)
const retrieved = new Date().toISOString().slice(0, "yyyy-mm-dd".length)
mkdirSync(folder, { recursive: true })
let written = 0
let unplaced = 0

for (const action of actions) {
  const rows = named.get(action.referentiecode_rdw)
  if (rows === undefined) continue
  const published = /^(\d{4})(\d\d)(\d\d)$/u.exec(action.publicatiedatum_rdw ?? "")
  const models = [...new Set(rows.flatMap((row) => row.type ?? []))].toSorted()
  const year = Number(published?.[1])
  const cars = [...new Set(models.flatMap((model) => {
    const english = model.replace("KLASSE", "CLASS")

    return families.filter((family) => family.model.test(english)).flatMap((family) => family.cars.filter((each) => each.from <= year && each.to >= year - yearsBefore).map((each) => `items/mercedes-benz/${each.car}`))
  }))].toSorted()
  if (published === null || cars.length === 0) {
    unplaced += 1
    continue
  }
  const code = action.referentiecode_rdw
  const category = categories[(action.categorie_defect ?? "").replace(/^.*? - /u, "")]
  const affected = Number(action.totaal_aantal_voertuigen_terugroepactie)
  const record = {
    $schema: "https://retrofit-commons.github.io/schema/issue.schema.json",
    ...Number.isInteger(affected) && affected > 0 ? { affected } : {},
    authority: "organisations/rdw",
    category: "recall",
    ...action.omschrijving_defect === undefined ? {} : { causes: [action.omschrijving_defect] },
    code: `NL-${code}`,
    date: `${String(published[1])}-${String(published[2])}-${String(published[3])}`,
    name: `${category ?? "Recall"} (Netherlands ${code})`,
    notes: `Dutch recall, with its cause in Dutch as published. RDW names ${models.join(", ")} and no model year or body code, so this is placed on the vehicles of those lines in production from ${String(year - yearsBefore)} to ${String(year)}, and may not concern each of them.`,
    sources: [{ retrieved, title: "RDW open data: recalls", url: `https://opendata.rdw.nl/resource/j9yg-7rg9.json?referentiecode_rdw=${code}` }],
    type: "issue",
    when: cars,
  }
  writeFileSync(`${folder}/nl-${code.toLowerCase()}.json`, `${JSON.stringify(record, undefined, 2)}\n`)
  written += 1
}

console.log(`${String(written)} recorded; ${String(unplaced)} for models or years with no record`)
