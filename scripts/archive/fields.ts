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
  [`${technical}GROUP5_PKW_PRODDETAIL`]: "productionDetails",
  [`${technical}GROUP5_PKW_PREISE`]: "prices",
}

/** The archive's newer pages name the same kinds of fact another way: each name after their common prefix, and its field. */
const newerFields: Readonly<Record<string, string>> = {
  PT_ENERGIESPEICHER_GPE_BETRIEBSSPANNUNG: "batteryOperatingVoltage",
  PT_ENERGIESPEICHER_GPE_GEWICHT_NORM: "batteryWeight",
  PT_ENERGIESPEICHER_GPE_MAX_LADELEISTUNG_WECHSELSTROM: "chargingPowerAc",
  PT_ENERGIESPEICHER_GPE_LADEZEIT_WECHSELSTROM: "chargingTimeAc",
  PT_GETRIEBE_FL_GPGF_REICHWEITE_REIN_ELEKTRISCH: "electricRange",
  PT_MOTOR_GPM_ARBEITSVERFAHREN: "combustionPrinciple",
  PT_MOTOR_GPM_ABGASNACHBEHANDLUNG: "exhaustTreatment",
  PT_MOTOR_GPM_ANORDNUNG: "engineLayout",
  PT_MOTOR_GPM_EINBAURICHTUNG: "engineOrientation",
  PT_MOTOR_GPM_BAUMUSTERNUMMER: "engineType",
  PT_MOTOR_GPM_ZYLINDERZAHL_ANORDNUNG: "cylinderArrangement",
  PT_MOTOR_GPM_BOHRUNG: "bore",
  PT_MOTOR_GPM_HUB: "stroke",
  PT_MOTOR_GPM_HUBRAUM: "displacement",
  PT_MOTOR_GPM_VERDICHTUNGSVERHAELTNIS: "compressionRatio",
  PT_MOTOR_GPM_NENNLEISTUNG: "ratedOutput",
  PT_MOTOR_GPM_NENNDREHMOMENT: "ratedTorque",
  PT_MOTOR_GPM_VENTILANZAHL_PRO_ZYLINDER: "valvesPerCylinder",
  PT_MOTOR_GPM_VENTILSTEUERUNG: "valveOperation",
  PT_MOTOR_GPM_NOCKENWELLENANTRIEB: "camshaftDrive",
  PT_MOTOR_GPM_EINSPRITZANLAGE_ORT: "injectionLocation",
  PT_MOTOR_GPM_EINSPRITZ_PUMPE_ANLAGE_TYP: "fuelSystem",
  PT_MOTOR_GPM_EINSPRITZPUMPE_BAUART: "injectionPumpType",
  PT_MOTOR_GPM_KUEHLMITTEL_FUELLMENGE_MIT_HEIZUNG: "coolantCapacity",
  PT_MOTOR_GPM_OELWECHSELMENGE_MIT_FILTER: "oilChangeQuantity",
  PT_MOTOR_GPM_BORDNETZ_SPANNUNG: "supplyVoltage",
  PT_MOTOR_GPM_GENERATOR: "generator",
  PT_MOTOR_GPM_ZUENDSYSTEM: "ignitionSystem",
  PT_MOTOR_GPM_TANKINHALTDAVON_RESERVE: "fuelTankCapacity",
  PT_MOTOR_GPM_KRAFTSTOFFBEHAELTER_LAGE: "fuelTank",
  PT_FAHRWERK_KRAFT_GPFK_RADAUFHAENGUNG_VORNE_ART: "frontSuspension",
  PT_FAHRWERK_KRAFT_GPFK_VORDERACHSE: "frontAxle",
  PT_FAHRWERK_KRAFT_GPFK_RADAUFHAENGUNG_HINTEN_ART: "rearSuspension",
  PT_FAHRWERK_KRAFT_GPFK_HINTERACHSE: "rearAxle",
  PT_FAHRWERK_KRAFT_GPFK_FEDERUNG_VORNEHINTEN: "springs",
  PT_FAHRWERK_KRAFT_GPFK_LENKGETRIEBE_ART: "steering",
  PT_FAHRWERK_KRAFT_GPFK_LENKHILFE: "steeringAssistance",
  PT_FAHRWERK_KRAFT_GPFK_BREMSEN_VORN: "frontBrakes",
  PT_FAHRWERK_KRAFT_GPFK_BREMSEN_HINTEN: "rearBrakes",
  PT_FAHRWERK_KRAFT_GPFK_BREMSSATTEL_VORN: "frontBrakeCaliper",
  PT_FAHRWERK_KRAFT_GPFK_BREMSSATTEL_HINTEN: "rearBrakeCaliper",
  PT_FAHRWERK_KRAFT_GPFK_SCHEIBEN_TROMMELDM_VORN: "frontBrakeDiameter",
  PT_FAHRWERK_KRAFT_GPFK_SCHEIBEN_TROMMELDM_HINTEN: "rearBrakeDiameter",
  PT_FAHRWERK_KRAFT_GPFK_FESTSTELLBREMSE_BETAETIGUNG: "parkingBrake",
  PT_FAHRWERK_KRAFT_GPFK_FELGENBEZEICHNUNG_VORNE: "frontRims",
  PT_FAHRWERK_KRAFT_GPFK_FELGENBEZEICHNUNG_HINTEN: "rearRims",
  PT_FAHRWERK_KRAFT_GPFK_BEREIFUNGRAEDER_VORN: "frontTyres",
  PT_FAHRWERK_KRAFT_GPFK_BEREIFUNGRAEDER_HINTEN: "rearTyres",
  PT_FAHRWERK_KRAFT_GPFK_ANTRIEB: "drivenWheels",
  PT_GETRIEBE_FL_GPGF_GETRIEBE: "gearing",
  PT_GETRIEBE_FL_GPGF_GETRIEBETYPBEZEICHNUNG: "gearboxType",
  PT_GETRIEBE_FL_GPGF_VERFUEGBARKEIT: "gearboxAvailability",
  PT_GETRIEBE_FL_GPGF_KUPPLUNG: "clutch",
  PT_GETRIEBE_FL_GPGF_GETRIEBEBAUART: "gearboxDesign",
  PT_GETRIEBE_FL_GPGF_GETRIEBESTEUERUNG: "gearShift",
  PT_GETRIEBE_FL_GPGF_VORWAERTSGAENGE_GESAMTZAHL: "forwardGears",
  PT_GETRIEBE_FL_GPGF_GETRIEBEUEBERSETZUNG: "gearRatios",
  PT_GETRIEBE_FL_GPGF_UEBERSETZUNG_ACHSANTRIEB: "finalDriveRatio",
  PT_GETRIEBE_FL_GPGF_HOECHSTGESCHWINDIGKEIT: "maximumSpeed",
  PT_GETRIEBE_FL_GPGF_BESCHLEUNIGUNG_0_100_KMH: "acceleration",
  PT_GETRIEBE_FL_GPGF_KRAFTSTOFFVERB_GEM_RICHTLINIE: "fuelConsumption",
  PT_ABMESS_GEWICHT_GPAG_RADSTAND: "wheelbase",
  PT_ABMESS_GEWICHT_GPAG_SPURWEITE_VORNE: "frontTrack",
  PT_ABMESS_GEWICHT_GPAG_SPURWEITE_HINTEN: "rearTrack",
  PT_ABMESS_GEWICHT_GPAG_FAHRZEUGLAENGE: "length",
  PT_ABMESS_GEWICHT_GPAG_FAHRZEUGBREITE: "width",
  PT_ABMESS_GEWICHT_GPAG_FAHRZEUGHOEHE_FAHRFERTIG: "height",
  PT_ABMESS_GEWICHT_GPAG_CW_WERT: "dragCoefficient",
  PT_ABMESS_GEWICHT_GPAG_WENDEKREISDURCHMESSER: "turningCircle",
  PT_ABMESS_GEWICHT_GPAG_LEERGEWICHT: "kerbWeight",
  PT_ABMESS_GEWICHT_GPAG_ZUL_GESAMTGEWICHT: "grossWeight",
  PT_ABMESS_GEWICHT_GPAG_ZUL_ACHSLAST_VORNE: "frontAxleLoad",
  PT_ABMESS_GEWICHT_GPAG_ZUL_ACHSLAST_HINTEN: "rearAxleLoad",
  PT_ABMESS_GEWICHT_GPAG_ZULADUNG: "payload",
  PKW_TYPEN_ALLGEMEINE_DATEN_GTDA_STK: "unitsProduced",
  PKW_TYPEN_ALLGEMEINE_DATEN_GTDA_PREISE: "prices",
  PT_ABMESS_GEWICHT_GPAG_ZUL_ANHAENGELAST: "trailerLoad",
  PT_FAHRWERK_KRAFT_GPFK_ALLRAD_MOMENTENVERT_VO_HI: "torqueDistribution",
  PT_MOTOR_GPM_SYSTEMLEISTUNG: "systemOutput",
  PT_MOTOR_GPM_SYSTEMDREHMOMENT: "systemTorque",
  PT_ENERGIESPEICHER_GPE_BATTERIE_TYP: "batteryType",
  PT_ENERGIESPEICHER_GPE_NOMINALKAPAZITAET: "batteryNominalCapacity",
  PT_ENERGIESPEICHER_GPE_MAXIMALLEISTUNG: "batteryMaximumPower",
  PT_ENERGIESPEICHER_GPE_NENNSPANNUNG: "batteryVoltage",
  PT_MOTOR_GPM_MOTOR_TYP_BAUART: "motorType",
  PT_MOTOR_GPM_NENNLEISTUNG_2: "motorOutput",
  PT_MOTOR_GPM_NENNDREHMOMENT_2: "motorTorque",
  PT_FAHRWERK_KRAFT_GPFK_KRAFTUEBERTRAGUNG: "driveshaft",
  PT_FAHRWERK_KRAFT_GPFK_MAX_BOESCHUNGSWINKEL: "approachAngle",
  PT_FAHRWERK_KRAFT_GPFK_MAX_WATTTIEFE: "fordingDepth",
  PT_FAHRWERK_KRAFT_GPFK_STEIGFAEHIGKEIT: "climbingAbility",
  PT_FAHRWERK_KRAFT_GPFK_RAMPENWINKEL_BEI_ZUL_GESGEW: "breakoverAngle",
  PT_MOTOR_GPM_BATTERIEKAPAZITAET: "batteryCapacity",
  PT_FAHRWERK_KRAFT_GPFK_RAHMENAUSFUEHRUNG: "frame",
  PT_FAHRWERK_KRAFT_GPFK_MAX_SCHRAEGLAGE: "tiltAngle",
  PT_GETRIEBE_FL_GPGF_UEBERSETZUNG_VERTEILERGETR_STR: "transferRatioRoad",
  PT_GETRIEBE_FL_GPGF_UEBERSETZUNG_VERTEILERGETR_GELAENDE: "transferRatioOffRoad",
}
const newerPrefix = "GR_PKW_TYPEN_TECH_DATEN_GR_"

export type Fields = Record<string, string | number>

/** A value that is wholly one figure also becomes numbers; anything with more to it stays only as text. */
const figures = (fields: Readonly<Fields>): Fields => {
  const output = /^(\d+) kW \/ (\d+) (?:DIN\/)?hp at (\d+) rpm$/u.exec(String(fields.ratedOutput))
  const torque = /^(\d+) Nm at (\d+(?: ?- ?\d+)?) rpm$/u.exec(String(fields.ratedTorque))
  // Pre-production, then series production, then its end; a car is dated from series production.
  const period = /^(?:\d\d\.\d{4} \/ )?(0[1-9]|1[0-2])\.(\d{4}) - (0[1-9]|1[0-2])\.(\d{4})$/u.exec(String(fields.productionPeriod))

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
    const field = code.startsWith(newerPrefix) ? newerFields[code.slice(newerPrefix.length)] : textFields[code]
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
