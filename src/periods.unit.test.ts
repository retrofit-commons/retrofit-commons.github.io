import assert from "node:assert/strict"
import { test } from "node:test"
import { listed } from "./exclusion.ts"
import { loadModel } from "./model.ts"
import { switcher } from "./siblings.ts"
import { boats, item, repository } from "./test-support.ts"

const skiff = "items/acme/skiff"
const period = { from: { type: "period" }, to: { type: "period" } }
const made = (name: string, from: string, to: string): object => ({ name, from, to })

// An era's last month is the next one's first.
void test("a configuration made wholly within one phase has it", (context) => {
  const files = {
    ...boats,
    "kinds/boat.json": { type: "kind", name: "Boat", host: true, positions: { motor: { name: "Motor", holds: 1 } }, dimensions: { hull: { name: "Hull", fields: period }, era: { name: "Era", fields: period } } },
    "items/acme/skiff/index.json": item("boat", "Skiff", {
      hull: { early: made("Early", "2002-09", "2006-06"), long: made("Long", "2005", "2008"), late: made("Late", "2007", "2009") },
      era: { old: made("Old", "2002", "2006-06"), new: made("New", "2006-06", "2009") },
      configurations: {
        early: { of: [`${skiff}/hull/early`, "items/acme/m1"] },
        late: { of: [`${skiff}/hull/late`, "items/acme/m1"] },
        across: { of: [`${skiff}/hull/long`, "items/acme/m2"] },
      },
    }),
  }
  const model = loadModel(repository(context, files))
  const eras = (name: string): string[] => listed(model.nodes.get(`${skiff}/configurations/${name}`) ?? assert.fail()).filter((path) => path.includes("/era/"))

  assert.deepEqual(eras("early"), [`${skiff}/era/old`])
  assert.deepEqual(eras("across"), [])
  // Another era is on record for the host, but the dates settle this one, so there is nothing to ask.
  assert.deepEqual(switcher(model, `${skiff}/configurations/early`).map(({ name }) => name).filter((name) => name === "Era"), [])
})
