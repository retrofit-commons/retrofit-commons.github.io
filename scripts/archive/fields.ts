/** Where each labelled fact of a passenger car's page goes: the car's variant field for the archive's own name of it. */
import type { Property } from "./properties.ts"

const technical = "PKW_TECH_DATA_PKW_"

const textFields: Readonly<Record<string, string>> = {
  PKW_KONSTBEZ: "designName",
  PKW_BAUREIHE: "code",
  PKW_AUFBAU: "structure",
  PKW_TUERENANZAHL: "doors",
  PKW_BETATYPBM: "typeRemark",
  PKW_PRODJAHRE: "productionPeriod",
  PKW_PRODJAHRBM: "productionPeriodNote",
  [`${technical}GROUP1_PKW_MOTOR`]: "combustionPrinciple",
  [`${technical}GROUP1_PKW_MOT_ANORD`]: "engineLayout",
  [`${technical}GROUP1_PKW_BAUMUSTER`]: "engineType",
  [`${technical}GROUP1_PKW_ZYLINDERZA`]: "cylinderArrangement",
  [`${technical}GROUP1_PKW_BOHRUNG_X_`]: "boreAndStroke",
  [`${technical}GROUP1_PKW_HUBRAUM`]: "displacement",
  [`${technical}GROUP1_PKW_VERDICHTUN`]: "compressionRatio",
  [`${technical}GROUP1_PKW_LEISTUNG`]: "ratedOutput",
  [`${technical}GROUP1_PKW_DREHMOMENT`]: "ratedTorque",
  [`${technical}GROUP1_PKW_VENTILE`]: "valves",
  [`${technical}GROUP1_PKW_VENTILSTEU`]: "valveOperation",
  [`${technical}GROUP1_PKW_NOCKANTRIE`]: "camshaftDrive",
  [`${technical}GROUP1_PKW_GEMISCHBIL`]: "fuelSystem",
  [`${technical}GROUP1_PKW_KRAFTSTOF1`]: "fuelTank",
  [`${technical}GROUP2_PKW_RAHMEN`]: "frame",
  [`${technical}GROUP2_PKW_VORDERRADA`]: "frontSuspension",
  [`${technical}GROUP2_PKW_HINTERRADA`]: "rearSuspension",
  [`${technical}GROUP2_PKW_FEDERUNGVO`]: "frontSprings",
  [`${technical}GROUP2_PKW_FEDERUNGHI`]: "rearSprings",
  [`${technical}GROUP2_PKW_STOSSDAEMP`]: "shockAbsorbers",
  [`${technical}GROUP2_PKW_LENKUNG`]: "steering",
  [`${technical}GROUP2_PKW_FUSBREMSE2`]: "footBrake",
  [`${technical}GROUP2_PKW_HANDBREMSE`]: "parkingBrake",
  [`${technical}GROUP2_PKW_RAEDER`]: "wheels",
  [`${technical}GROUP2_PKW_FELGEN`]: "wheelRims",
  [`${technical}GROUP2_PKW_REIFEN`]: "tyres",
  [`${technical}GROUP2_PKW_ANTRIEBRAD`]: "drivenWheels",
  [`${technical}GROUP2_PKW_KRAFTUEB`]: "driveshaft",
  [`${technical}GROUP3_PKW_GETRIEBE`]: "gearing",
  [`${technical}GROUP3_PKW_VERFUEGBAR`]: "gearboxAvailability",
  [`${technical}GROUP3_PKW_SCHALTUNG`]: "gearShift",
  [`${technical}GROUP3_PKW_KUPPLUNG`]: "clutch",
  [`${technical}GROUP3_PKW_GETRIEBART`]: "gearboxDesign",
  [`${technical}GROUP3_PKW_UEBERSETZ`]: "gearRatios",
  [`${technical}GROUP3_PKW_ANTRIEBUEB`]: "finalDriveRatio",
  [`${technical}GROUP3_PKW_VMAX`]: "maximumSpeed",
  [`${technical}GROUP3_PKW_BESCHLEUNI`]: "acceleration",
  [`${technical}GROUP3_PKW_VERBRAUCH`]: "fuelConsumption",
  [`${technical}GROUP3_PKW_VERBEMERK`]: "fuelConsumptionBasis",
  [`${technical}GROUP4_PKW_RADSTAND`]: "wheelbase",
  [`${technical}GROUP4_PKW_SPUR_VORN`]: "track",
  [`${technical}GROUP4_PKW_GES_LAENGE`]: "length",
  [`${technical}GROUP4_PKW_GES_BREITE`]: "width",
  [`${technical}GROUP4_PKW_GES_HOEHE`]: "height",
  [`${technical}GROUP4_PKW_FAHRGEST2`]: "chassisWeight",
  [`${technical}GROUP4_PKW_WAGENGEW1`]: "kerbWeight",
  [`${technical}GROUP4_PKW_LEERGEWBEM`]: "weightBasis",
  [`${technical}GROUP4_PKW_ZULAESSIG1`]: "grossWeight",
  [`${technical}GROUP5_PKW_PRODTOTAL`]: "unitsProduced",
  [`${technical}GROUP5_PKW_PREISE`]: "prices",
}

export type Fields = Record<string, string | number>

/** A value that is wholly one figure also becomes numbers; anything with more to it stays only as text. */
const figures = (fields: Readonly<Fields>): Fields => {
  const output = /^(\d+) kW \/ (\d+) hp at (\d+) rpm$/u.exec(String(fields.ratedOutput))
  const torque = /^(\d+) Nm at (\d+(?: ?- ?\d+)?) rpm$/u.exec(String(fields.ratedTorque))
  // Pre-production, then series production, then its end; a car is dated from series production.
  const period = /^(?:\d\d\.\d{4} \/ )?(\d\d)\.(\d{4}) - (\d\d)\.(\d{4})$/u.exec(String(fields.productionPeriod))

  return {
    // The archive's "hp" is the metric horsepower, which the records call PS.
    ...output === null ? {} : { powerKw: Number(output[1]), powerPs: Number(output[2]), powerRpm: output[3] ?? "" },
    ...torque === null ? {} : { torqueNm: Number(torque[1]), torqueRpm: torque[2] ?? "" },
    ...period === null ? {} : { from: `${period[2] ?? ""}-${period[1] ?? ""}`, to: `${period[4] ?? ""}-${period[3] ?? ""}` },
  }
}

/** The variant's fields for a page's facts. A fact stated for several gearboxes keeps each under its name. */
export const variantFields = (properties: readonly Property[]): Fields => {
  const said = new Map<string, string[]>()
  for (const { code, block, label, value } of properties) {
    const field = textFields[code]
    if (field === undefined) throw new Error(`no field for ${code} (${label})`)
    if (value === "") continue
    const entry = block === "" ? value : `${block}: ${value}`
    said.set(field, [...said.get(field) ?? [], entry])
  }
  const fields: Fields = Object.fromEntries([...said].map(([field, entries]) => [field, entries.join(" | ")]))

  return { ...fields, ...figures(fields) }
}

/** What one series page says of a variant, with the years that series page covers. */
export interface Phase { years: string, fields: Fields }

/**
 * A variant described by more than one series page, one for each phase. What the phases share is stated once; what differs keeps each under its years, which is no dispute. The dates run from the first phase to the last.
 */
export const combinePhases = (phases: readonly Phase[]): Fields => {
  const names = new Set(phases.flatMap(({ fields }) => Object.keys(fields)))

  return Object.fromEntries([...names].flatMap((name): [string, string | number][] => {
    const said = phases.flatMap(({ years, fields }) => {
      const value = fields[name]

      return value === undefined ? [] : [{ years, value }]
    })
    const values = [...new Set(said.map(({ value }) => value))]
    const [first] = values
    if (first === undefined) return []
    if (name === "from") return [[name, values.map(String).toSorted()[0] ?? first]]
    if (name === "to") return [[name, values.map(String).toSorted().at(-1) ?? first]]
    if (values.length === 1) return [[name, first]]
    // A number can hold only one phase's figure, so the text beside it speaks for both.
    if (said.some(({ value }) => typeof value === "number") || name.endsWith("Rpm")) return []

    return [[name, said.map(({ years, value }) => `${years}: ${String(value)}`).join(" | ")]]
  }))
}
