import assert from "node:assert/strict"
import { test } from "node:test"
import { combinePhases, variantFields } from "./fields.ts"

const fact = (code: string, value: string, block = "") => ({ code, block, label: code, value })
const group = (name: string) => `PKW_TECH_DATA_PKW_GROUP1_PKW_${name}`
const gearbox = "PKW_TECH_DATA_PKW_GROUP3_PKW_KUPPLUNG"

void test("a value that is wholly one figure also becomes numbers", () => {
  const fields = variantFields([fact(group("LEISTUNG"), "100 kW / 136 hp at 4000 rpm"), fact("PKW_PRODJAHRE", "02.2001 / 01.2002 - 05.2006")])
  assert.deepEqual(`${String(fields.powerKw)} ${String(fields.powerPs)} ${String(fields.powerRpm)} ${String(fields.from)} ${String(fields.to)}`, "100 136 4000 2002-01 2006-05")
})

void test("a value with more to it stays only as text", () => {
  const value = "90 hp at 3200 rpm, with supercharger 144 hp at 3600 rpm"
  assert.deepEqual(variantFields([fact(group("LEISTUNG"), value)]), { ratedOutput: value })
})

void test("a fact of several gearboxes keeps each under its name, and empty values are left out", () => {
  assert.deepEqual(variantFields([fact(gearbox, "dry", "Manual"), fact(gearbox, "converter", "Automatic"), fact(group("MOTOR"), "")]), { clutch: "Manual: dry | Automatic: converter" })
})

void test("a fact with no field is an error", () => {
  assert.throws(() => variantFields([fact("PKW_NEW", "x")]), /no field for PKW_NEW/u)
})

void test("phases share what agrees, keep what differs under its years and span their dates", () => {
  const combined = combinePhases([
    { years: "2002-2006", fields: { code: "1", from: "2002-01", to: "2006-05", powerKw: 100, ratedOutput: "a" } },
    { years: "2006-2009", fields: { code: "1", from: "2006-05", to: "2009-01", powerKw: 110, ratedOutput: "b" } },
  ])
  assert.deepEqual(combined, { code: "1", from: "2002-01", to: "2009-01", ratedOutput: "2002-2006: a | 2006-2009: b" })
})

void test("the newer pages' names go to the same fields, and an unknown one is an error", () => {
  const newer = "GR_PKW_TYPEN_TECH_DATEN_GR_PT_MOTOR_GPM_"
  const fields = variantFields([fact(`${newer}NENNLEISTUNG`, "100 kW / 136 DIN/hp at 4000 rpm")])
  assert.equal(`${String(fields.ratedOutput)}, ${String(fields.powerPs)}`, "100 kW / 136 DIN/hp at 4000 rpm, 136")
  assert.throws(() => variantFields([fact(`${newer}NEW`, "x")]), /no field for/u)
})

void test("a production period with an impossible month, as the archive sometimes prints, gives no dates", () => {
  const fields = variantFields([fact("PKW_PRODJAHRE", "04.2007 / 20.2007 - 05.2009")])
  assert.deepEqual(Object.keys(fields), ["productionPeriod"])
})
