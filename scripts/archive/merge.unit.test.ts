import assert from "node:assert/strict"
import { test } from "node:test"
import { matchVariant, mergeVariant, newKey, states, titleName } from "./merge.ts"

const page = { url: "https://example.com/archive", retrieved: "2030-01-01" }
const other = "https://example.com/other"
const recorded = 90
const archived = 92

void test("a variant is found by its code and name together", () => {
  const variants = { a: { name: "R 20", code: "1" }, b: { name: "R 20 Guard", code: "1" }, c: { name: "R 20 Kompressor", code: "2" } }
  assert.equal(matchVariant(variants, "R 20 Guard (special protection model B4)", "1"), "b")
  assert.equal(matchVariant(variants, "R 20 Compressor", "2"), "c")
  assert.equal(matchVariant(variants, "R 30", "1"), undefined)
  assert.throws(() => matchVariant({ a: variants.a, z: variants.a }, "R 20", "1"), /matches a and z/u)
})

void test("a fact another source states differently becomes disputed, and importing again changes nothing", () => {
  const merged = mergeVariant({ name: "R", sources: [other], powerKw: recorded }, { powerKw: archived, wheelbase: "1 mm" }, [page])
  assert.deepEqual(merged.powerKw, { disputed: [{ value: recorded, sources: [other] }, { value: archived, sources: [page] }] })
  assert.equal(merged.wheelbase, "1 mm")
  assert.ok(states(merged.powerKw, archived))
  assert.deepEqual(mergeVariant(merged, { powerKw: archived, wheelbase: "1 mm" }, [page]), merged)
})

void test("a fact only the archive states is replaced, and a dispute it leaves is resolved", () => {
  assert.equal(mergeVariant({ name: "R", sources: [page], powerKw: recorded }, { powerKw: archived }, [page]).powerKw, archived)
  const merged = mergeVariant({ name: "R", sources: [other], powerKw: recorded }, { powerKw: archived }, [page])
  assert.equal(mergeVariant(merged, { powerKw: recorded }, [page]).powerKw, recorded)
})

void test("a new variant's key is its name and code as words", () => {
  assert.equal(newKey("R 20 Coupé (B4) »x«", "123.456"), "r-20-coupe-b4-x-123-456")
  assert.equal(newKey("R 20", undefined), "r-20")
})

void test("a title's years and later name do not make it another variant", () => {
  const variants = { a: { name: "R 20 CDI", code: "1" }, b: { name: "R 20 d", code: "1" }, c: { name: "R 30 Sport / R 30", code: "2" } }
  assert.equal(matchVariant(variants, "R 20 CDI Sport, 2012 - 2015 (from 2013: R 20 CDI)", "1"), "a")
  assert.equal(matchVariant(variants, "R 30 Sport, approx. 2012 - 2015", "2"), "c")
  assert.equal(titleName("R 40 [auto], 2012 - 2013 (from approx. 04.2013: R 40)"), "R 40 [auto]")
})

void test("a note on where it was sold, or a later name given in German, is no part of the name", () => {
  assert.equal(titleName("R 20 (only for export until 2017)"), "R 20")
  assert.equal(titleName("R 50 4MATIC (ab 03.2013: R 50)"), "R 50 4MATIC")
  assert.equal(matchVariant({ a: { name: "R 50", code: "1" } }, "R 50 Sport (ab 03.2013: R 50)", "1"), "a")
})

void test("a body word the type code already says is left out, but never to match a name that stands for two cars", () => {
  const variants = { a: { name: "R 20", code: "1" }, b: { name: "R 30 / R 30 Sport", code: "2" } }
  assert.equal(matchVariant(variants, "R 20 Roadster, 2011 - 2014", "1"), "a")
  assert.equal(matchVariant(variants, "R 30 Coupé", "2"), undefined)
  assert.equal(titleName("R 20 (only as export model for North America)"), "R 20")
})

void test("a record of one name is chosen over one that stands for two", () => {
  const variants = { a: { name: "R 20 / R 30", code: "1" }, b: { name: "R 30", code: "1" } }
  assert.equal(matchVariant(variants, "R 30, 2009 - 2012", "1"), "b")
  assert.equal(matchVariant(variants, "R 20", "1"), "a")
})

void test("a long wheelbase written out, in either language, is the same as its abbreviation", () => {
  const variants = { a: { name: "R 20 LWB", code: "1" } }
  for (const name of ["R 20 long wheelbase", "R 20 lang"]) assert.equal(matchVariant(variants, name, "1"), "a")
})

void test("every way the archive notes a car was sold abroad is left out of its name", () => {
  for (const note of ["only for export until 2017", "only as export model for North America", "export model only", "for export only until 2011"]) assert.equal(titleName(`R 20 (${note})`), "R 20")
})

void test("the number of doors, or an estate's body word on either side, does not make another variant", () => {
  const variants = { a: { name: "R 20", code: "1" }, b: { name: "R 30 CDI Wagon", code: "2" } }
  assert.equal(matchVariant(variants, "R 20 5-door", "1"), "a")
  assert.equal(matchVariant(variants, "R 30 CDI", "2"), "b")
  assert.equal(matchVariant(variants, "R 30 CDI Estate", "2"), "b")
})

void test("a cabriolet, a station wagon and a partner's name are also already said by the type code", () => {
  const variants = { a: { name: "CLK 200 Kompressor", code: "1" }, b: { name: "E 200", code: "2" }, c: { name: "SLR", code: "3" } }
  assert.equal(matchVariant(variants, "CLK 200 Compressor Cabriolet", "1"), "a")
  assert.equal(matchVariant(variants, "E 200 station wagon", "2"), "b")
  assert.equal(matchVariant(variants, "SLR McLaren", "3"), "c")
})

void test("two levels of special protection are two cars, though a name without a level matches either", () => {
  const variants = { a: { name: "R 20 (special protection model B6)", code: "1" }, b: { name: "R 20 (special protection model B7)", code: "1" }, c: { name: "R 30 Guard", code: "2" } }
  assert.equal(matchVariant(variants, "R 20 (special protection model B6), 2001 - 2008", "1"), "a")
  assert.equal(matchVariant({ b: variants.b }, "R 20 (special protection model B6)", "1"), undefined)
  assert.equal(matchVariant(variants, "R 30 Guard (special protection model B4)", "2"), "c")
})

void test("an engine's size, the 1993 renaming, an AMG supercharger and German protection wording do not make another car", () => {
  const variants = { a: { name: "R 20", code: "1" }, b: { name: "600 SL", code: "2" }, c: { name: "S 55 AMG Kompressor", code: "3" }, d: { name: "R 30 Guard (special protection model B6/B7)", code: "4" } }
  assert.equal(matchVariant(variants, "R 20 station wagon (2.0-liter engine)", "1"), "a")
  assert.equal(matchVariant(variants, "SL 600", "2"), "b")
  assert.equal(matchVariant(variants, "S 55 AMG", "3"), "c")
  assert.equal(matchVariant(variants, "R 30 Guard (Sonderschutz-Ausführung B6/B7)", "4"), "d")
  assert.equal(matchVariant(variants, "R 20 (3.4-liter engine)", "1"), undefined)
})

void test("a name is matched with or without its accents", () => {
  assert.equal(matchVariant({ a: { code: "140.063", name: "S 420 Coupé" } }, "S 420 Coupe, 1994 - 1996", "140.063"), "a")
})

void test("the archive's other spellings of a recorded name are matched", () => {
  const variants = { a: { name: "200 Sedan", code: "1" }, b: { name: "R 20 Cabriolet", code: "2" }, c: { name: "R 30", code: "3" } }
  assert.equal(matchVariant(variants, "200/8, 1973 - 1976", "1"), "a")
  assert.equal(matchVariant(variants, "R 20 Convertible, 1961 - 1965", "2"), "b")
  assert.equal(matchVariant(variants, "R 30; from 06.1993: S 30, 1991 - 1994", "3"), "c")
  assert.equal(titleName("R 50, from 1926: R 55, 1921 - 1927"), "R 50, from 1926: R 55")
})

void test("words the shared type code accounts for do not make another variant, unless they fit two records", () => {
  const same: readonly (readonly [string, string])[] = [["E 200", "E 200 Coupe"], ["250 TD Turbo", "250 TD Turbodiesel"], ["E 300 Diesel T", "E 300 Diesel station wagon"], ["R 20 CDI LWB Rolling Chassis", "R 20 CDI long-wheelbase chassis"], ["250 C 2.8 Coupé", "250 C (2.8-liter engine)"], ["300 S Cabriolet", "300 S Cabriolet A"]]
  for (const [name, title] of same) assert.equal(matchVariant({ a: { name, code: "1" } }, title, "1"), "a", title)
  for (const title of ["R 20 long wheelbase", "R 20 BlueEFFICIENCY", "R 20 (ECE version)", "R 20 (M 111 engine)"]) assert.equal(matchVariant({ a: { name: "R 20", code: "1" } }, title, "1"), undefined, title)
  assert.equal(matchVariant({ a: { name: "R 20 Turbo", code: "1" }, b: { name: "R 20 Turbo T", code: "1" } }, "R 20 Turbodiesel", "1"), undefined)
  assert.equal(matchVariant({ a: { name: "R 20 CDI", code: "1" } }, "R 20 CDI long-wheelbase chassis", "1"), undefined)
})
