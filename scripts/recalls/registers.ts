/**
 * Records the Mercedes-Benz recalls of the German, Israeli, South Korean and Argentine registers, each from its own free download kept outside the repository.
 * Run as `node scripts/recalls/registers.ts <kba.csv> <israel.json> <korea.csv>`, with the files of:
 * https://www.kba-online.de/rrdb/buerger/api/rueckruf/export?format=csv&type=cars (Datenlizenz Deutschland, attribution 2.0),
 * https://data.gov.il/api/3/action/datastore_search?resource_id=2c33523f-87aa-44ec-a736-edbb0a82975e (Creative Commons Attribution),
 * https://www.data.go.kr/data/3048950/fileData.do (no restriction on use),
 * the CSV export of the sheet behind the product alerts of https://www.argentina.gob.ar (Creative Commons Attribution 4.0).
 */
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { z } from "zod"
import { rowsOf } from "./csv.ts"
import { type Listed, record } from "./place.ts"

const [kbaPath, israelPath, koreaPath, argentinaPath] = process.argv.slice(2)
if (kbaPath === undefined || israelPath === undefined || koreaPath === undefined || argentinaPath === undefined) throw new Error("usage: node scripts/recalls/registers.ts <kba.csv> <israel.json> <korea.csv> <argentina.csv>")

/** The rows of a delimited file, each by the heading of its column. */
const table = (text: string): Record<string, string>[] => {
  const [heading = [], ...rows] = rowsOf(text.replace(/^\uFEFF/u, ""))

  return rows.map((row) => Object.fromEntries(heading.map((name, index) => [name, (row[index] ?? "").trim()])))
}

/** Semicolon-separated text as comma-separated, every field quoted. */
const commas = (text: string): string => text.split("\n").map((line) => line.replace(/\r$/u, "").split(";").map((field) => `"${field.replace(/^"|"$/gu, "").replaceAll("\"", "\"\"")}"`).join(",")).join("\n")

/** A day written day first with dots, or year first; undefined when none is given. */
const day = (written: string): string | undefined => {
  const [, date, month, year] = /^(\d\d)\.(\d\d)\.(\d{4})/u.exec(written) ?? []
  if (date !== undefined) return `${String(year)}-${String(month)}-${date}`

  return /^\d{4}-\d\d-\d\d/u.exec(written)?.[0]
}

const built = (from: string, to: string): { built?: { from: string, to: string } } => {
  const first = day(from)
  const last = day(to)

  return first === undefined || last === undefined || first > last ? {} : { built: { from: first, to: last } }
}

const given = (value: string): string => (value === "N/A" || value === "keine" ? "" : value)

const german = table(commas(readFileSync(kbaPath, "utf8"))).filter((row) => /^(?:MERCEDES|MAYBACH)/u.test(row.Marke ?? ""))
record("Germany", german.map((row): Listed => {
  const reference = row["KBA-Referenznummer"] ?? ""
  const limits = given(row["Mögliche Eingrenzung der betroffenen Modelle"] ?? "")

  return {
    reference,
    code: `KBA-${reference}`,
    models: (row.Modell ?? "").split(/\s*[,/]\s*/u).filter((model) => model !== ""),
    ...built(row["Produktionszeitraum von"] ?? "", row["Produktionszeitraum bis"] ?? ""),
    published: day(row["Veröffentlichungsdatum"] ?? "") ?? "",
    authority: "organisations/kraftfahrt-bundesamt",
    country: "Germany",
    prefix: "de",
    name: row.Mangelbezeichnung ?? "Recall",
    cause: given(row.Mangelbeschreibung ?? ""),
    remedy: given(row["Beschreibung der Maßnahme"] ?? ""),
    affected: Number(row["Anzahl potentiell betroffene Fahrzeugteile und Fahrzeugzubehör weltweit"]) || 0,
    notes: `German recall, with its text in German as published.${limits === "" ? "" : ` The register narrows the models to: ${limits}.`}`,
    source: { title: "Kraftfahrt-Bundesamt recall database, dl-de/by-2-0", url: "https://www.kba-online.de/rrdb/buerger/api/rueckruf/export?format=csv&type=cars" },
  }
}))

const israeli = z.object({ result: z.object({ records: z.array(z.looseObject({ RECALL_ID: z.number(), TOZAR_TEUR: z.string().nullable(), DEGEM: z.string().nullable(), SHNAT_RECALL: z.number().nullable(), BUILD_BEGIN_A: z.string().nullable(), BUILD_END_A: z.string().nullable(), SUG_TAKALA: z.string().nullable(), TEUR_TAKALA: z.string().nullable() })) }) }).parse(JSON.parse(readFileSync(israelPath, "utf8"))).result.records
record("Israel", israeli.filter((row) => /^(?:MERCEDES|MAYBACH)/u.test(row.TOZAR_TEUR ?? "")).map((row): Listed => ({
  reference: String(row.RECALL_ID),
  code: `IL-${String(row.RECALL_ID)}`,
  models: (row.DEGEM ?? "").split(/\s*[,/]\s*/u).filter((model) => model !== ""),
  ...built(row.BUILD_BEGIN_A ?? "", row.BUILD_END_A ?? ""),
  published: String(row.SHNAT_RECALL),
  authority: "organisations/israel-ministry-of-transport",
  country: "Israel",
  prefix: "il",
  name: "Recall",
  cause: [row.SUG_TAKALA, row.TEUR_TAKALA].filter((part) => part !== null && part !== "").join(": "),
  notes: "Israeli recall, with its cause in Hebrew as published.",
  source: { title: "Israel Ministry of Transport recall notices (data.gov.il), CC BY", url: "https://data.gov.il/dataset/recall" },
})))

/* The Korean file has no reference and one row for each model: rows of one day and cause are one recall, named by as much of the cause's digest as tells them apart. */
const digestLength = 8
const korean = table(readFileSync(koreaPath, "utf8")).filter((row) => (row["제작자"] ?? "").includes("벤츠"))
record("South Korea", [...Map.groupBy(korean, (row) => `${row["리콜개시일"] ?? ""}\n${row["리콜사유"] ?? ""}`)].map(([key, rows]): Listed => {
  const [published = "", cause = ""] = key.split("\n")
  const froms = rows.map((row) => row["생산기간(부터)"] ?? "").toSorted()
  const tos = rows.map((row) => row["생산기간(까지)"] ?? "").toSorted()

  return {
    reference: `${published}-${createHash("sha256").update(cause).digest("hex").slice(0, digestLength)}`,
    models: rows.map((row) => row["차명"] ?? ""),
    ...built(froms[0] ?? "", tos.at(-1) ?? ""),
    published,
    authority: "organisations/korea-transportation-safety-authority",
    country: "Korea",
    prefix: "kr",
    name: "Recall",
    cause,
    notes: "South Korean recall, with its cause in Korean as published.",
    source: { title: "Korea Transportation Safety Authority vehicle defect recalls (data.go.kr)", url: "https://www.data.go.kr/data/3048950/fileData.do" },
  }
}))

const argentinaSheet = "https://docs.google.com/spreadsheets/d/1eUlKJFk-TYgZcmNd1-OMkMKSpeIOyNIgL4frzkKUnWs/export?format=csv"

/* The Argentine sheet has no reference: a row's day and text name it. Its columns are category, day, brand, models, defect and risks. */
const argentine = rowsOf(readFileSync(argentinaPath, "utf8")).filter(([category = "", , brand = ""]) => /^veh/iu.test(category) && /mercedes/iu.test(brand))
record("Argentina", argentine.map(([, date = "", , models = "", cause = ""]): Listed => {
  const published = date.trim().replaceAll("/", "-")

  return {
    reference: `${published}-${createHash("sha256").update(`${models}\n${cause}`).digest("hex").slice(0, digestLength)}`,
    models: models.split(/\s*(?:,|\/| y )\s*/u).filter((model) => model !== ""),
    published,
    authority: "organisations/argentina-consumer-protection",
    country: "Argentina",
    prefix: "ar",
    name: "Recall",
    cause: cause.trim(),
    notes: "Argentine product alert, with its text in Spanish as published.",
    source: { title: "Argentine consumer protection product alerts, CC BY 4.0", url: argentinaSheet },
  }
}))
