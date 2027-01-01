import assert from "node:assert/strict"
import { test } from "node:test"
import { carsOf, lineOf } from "./place.ts"

const recently = 2020

void test("a model's line is read from however a register writes it", () => {
  assert.equal(lineOf("C-KLASSE"), "C CLASS")
  assert.equal(lineOf("B.CLASS"), "B CLASS")
  assert.equal(lineOf("AMG GLC 300 4MATIC"), "GLC 300 4MATIC")
  assert.equal(lineOf("Maybach S 580 4MATIC"), "S CLASS")
  assert.equal(lineOf("Clase E"), "E CLASS")
})

void test("an engine size is not a series code, but a series code places its own line", () => {
  assert.ok(!carsOf(["GLC 220 d 4MATIC"], recently, recently).includes("items/mercedes-benz/s-class-220"))
  assert.deepEqual(carsOf(["E CLASS 214"], recently, recently), ["items/mercedes-benz/e-class-214"])
  assert.deepEqual(carsOf(["GLE 167"], recently, recently), ["items/mercedes-benz/gle-w167"])
  assert.deepEqual(carsOf(["164"], recently, recently), ["items/mercedes-benz/m-class-164"])
})
