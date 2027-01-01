/**
 * Records the Mercedes-Benz motor vehicle alerts of the European Commission's Safety Gate, which Commission Decision 2011/833/EU lets be reused under Creative Commons Attribution 4.0.
 * Run as `node scripts/recalls/safety-gate.ts <folder>`, with in the folder every weekly report's XML that https://ec.europa.eu/safety-gate-alerts/api/download/weeklyReport/list/xml/en lists, kept outside the repository.
 */
import { globSync, readFileSync } from "node:fs"
import { type Listed, record } from "./place.ts"

const [folder] = process.argv.slice(2)
if (folder === undefined) throw new Error("usage: node scripts/recalls/safety-gate.ts <folder>")

/** The text of an alert's element, which the reports write as character data or as it stands; empty when it is not given. */
const element = (alert: string, name: string): string => (new RegExp(`<${name}>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?</${name}>`, "su").exec(alert)?.[1] ?? "").replace(/\s+/gu, " ").trim()

/* The reports name a series by its code, such as "BR 213". 463 is not read, because two generations of the G-Class share it and only the years tell them apart. */
const seriesOf = (text: string): string[] => [...text.matchAll(/\bBR\s?(\d{3})(?!\d)/gu)].flatMap(([, code = ""]) => (code === "463" ? [] : [code]))

const alerts = globSync(`${folder}/*.xml`).flatMap((file) => readFileSync(file, "utf8").match(/<notifications[ >].*?<\/notifications>/gsu) ?? [])
const vehicles = alerts.filter((alert) => element(alert, "category") === "Motor vehicles" && /mercedes|maybach/iu.test(element(alert, "brand")))

record("Safety Gate", vehicles.map((alert): Listed => {
  const reference = element(alert, "caseNumber")
  const [, day = "", month = "", year = ""] = /^(\d\d)-(\d\d)-(\d{4})$/u.exec(element(alert, "publicationDate")) ?? []
  const codes = [...new Set(seriesOf(`${element(alert, "description")} ${element(alert, "batchNumber")}`))]
  const name = element(alert, "name")

  return {
    reference,
    code: `EU-${reference}`,
    models: codes.length > 0 ? codes : name.split(/\s*[,/]\s*/u).filter((model) => model !== ""),
    published: `${year}-${month}-${day}`,
    authority: "organisations/european-commission",
    country: "European Union",
    prefix: "eu",
    name: "Safety Gate alert",
    cause: element(alert, "danger"),
    remedy: element(alert, "measures"),
    notes: `An alert of the EU's Safety Gate, notified by ${element(alert, "notifyingCountry")}. Reported for ${name}. ${element(alert, "description")}`.trim(),
    source: { title: "European Commission Safety Gate, CC BY 4.0", url: element(alert, "reference") },
  }
}))
