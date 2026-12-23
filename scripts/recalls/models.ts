/** Which recorded car each model in the United States recall file is, by the file's model name and model year. */
export interface CarModels {
  car: string
  model: RegExp
  from: number
  to?: number
  /** Said on each recall where the model name also covers a car that is not this one. */
  caveat?: string
}

const openBodies = "(?!.*(?:COUPE|CABRIOLET))"

export const carModels: readonly CarModels[] = [
  { car: "items/mercedes-benz/cla-c178", model: /^CLA .*\(EV\)/u, from: 2026 },
  { car: "items/mercedes-benz/cle-c236", model: /\bCLE/u, from: 2024 },
  { car: "items/mercedes-benz/e-class-214", model: new RegExp(`^${openBodies}(?:AMG )?E ?(?:300|350|450|53)\\b`, "u"), from: 2024 },
  { car: "items/mercedes-benz/amg-gt-c192", model: /^AMG GT ?(?:43|55|63)/u, from: 2024, caveat: "The model name also covers the four-door AMG GT." },
  { car: "items/mercedes-benz/eqe-suv-x294", model: /EQE SUV/u, from: 2023 },
  { car: "items/mercedes-benz/eqe-v295", model: /^(?:AMG )?EQE(?! SUV)/u, from: 2023 },
  { car: "items/mercedes-benz/eqs-suv-x296", model: /EQS SUV/u, from: 2023 },
  { car: "items/mercedes-benz/eqs-v297", model: /^(?:AMG )?EQS(?! SUV)/u, from: 2022 },
  { car: "items/mercedes-benz/eqb-x243", model: /^EQB/u, from: 2022 },
  { car: "items/mercedes-benz/gla-h247", model: /\bGLA ?(?:\d|$)/u, from: 2021 },
  { car: "items/mercedes-benz/glc-x254", model: /\bGLC ?\d/u, from: 2023 },
  { car: "items/mercedes-benz/c-class-206", model: new RegExp(`^${openBodies}(?:AMG )?C ?(?:300|43|63)\\b`, "u"), from: 2022 },
  { car: "items/mercedes-benz/sl-r232", model: /^(?:AMG )?SL ?(?:43|55|63|680)/u, from: 2022 },
  { car: "items/mercedes-benz/s-class-223", model: new RegExp(`^${openBodies}(?:AMG )?S ?(?:450|500|580|63|650|680)\\b`, "u"), from: 2021 },
  { car: "items/mercedes-benz/gle-w167", model: /\bGLE ?\d/u, from: 2020 },
  { car: "items/mercedes-benz/gls-x167", model: /\bGLS ?\d/u, from: 2020 },
  { car: "items/mercedes-benz/a-class-w177", model: /^(?:AMG )?A[- ]?(?:CLASS|220|35)/u, from: 2019 },
  { car: "items/mercedes-benz/cls-c257", model: /^(?:AMG )?CLS ?(?:450|53)/u, from: 2019, to: 2023 },
  { car: "items/mercedes-benz/g-class-463", model: /^(?:AMG )?G ?(?:550|63)\b/u, from: 2019, to: 2024 },
  { car: "items/mercedes-benz/cla-c118", model: /^(?:AMG )?CLA ?(?:250|35|45)(?!.*EV)/u, from: 2020, to: 2025 },
  { car: "items/mercedes-benz/glb-x247", model: /^(?:AMG )?GLB ?(?:250|35)/u, from: 2020, to: 2026 },
  { car: "items/mercedes-benz/e-class-213", model: /^(?:AMG )?E[- ]?(?:CLASS|300|350|400|43|450|53|63)(?!\d)/u, from: 2017, to: 2023 },
  { car: "items/mercedes-benz/glc-x253", model: /^(?:AMG )?GLC[- ]?(?:CLASS|300|350|43|63)/u, from: 2016, to: 2022 },
  { car: "items/mercedes-benz/amg-gt-c190", model: /^(?:AMG ?)?GT(?: S| C| R)?$|^AMG GT(?: S| C| R)?$/u, from: 2016, to: 2021 },
  { car: "items/mercedes-benz/vito-447", model: /^METRIS/u, from: 2016, to: 2023 },
  { car: "items/mercedes-benz/c-class-205", model: /^(?:AMG )?C[- ]?(?:CLASS|300|350|43|400|450|63)(?!\d)/u, from: 2015, to: 2021 },
  { car: "items/mercedes-benz/gla-x156", model: /^(?:AMG )?GLA[- ]?(?:CLASS|250|45)/u, from: 2015, to: 2020 },
  { car: "items/mercedes-benz/cla-c117", model: /^(?:AMG )?CLA[- ]?(?:CLASS|250|45)(?!.*EV)/u, from: 2014, to: 2019 },
  { car: "items/mercedes-benz/s-class-222", model: /^(?:AMG |MAYBACH )?S[- ]?(?:CLASS|450|550|560|600|63|65)(?!\d)/u, from: 2014, to: 2020 },
  { car: "items/mercedes-benz/e-class-211", model: /^(?:E[- ]?CLASS|E ?(?:280|300|320|350|500|550|55|63)(?!\d))/u, from: 2003, to: 2009 },
]
