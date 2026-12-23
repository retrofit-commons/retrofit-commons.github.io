/** Which recorded car each model in the United States recall database is, by the database's model name and model year. */
export interface CarModels { car: string, model: RegExp, from: number, to?: number }

export const carModels: readonly CarModels[] = [
  { car: "items/mercedes-benz/cle-c236", model: /\bCLE/iu, from: 2024 },
  { car: "items/mercedes-benz/e-class-214", model: /^E-CLASS(?: WAGON)?$|^E ?(?:350|450)\b|AMG E ?53/iu, from: 2024 },
  { car: "items/mercedes-benz/amg-gt-c192", model: /^AMG GT ?(?:43|55|63)\b/iu, from: 2024 },
  { car: "items/mercedes-benz/eqe-suv-x294", model: /EQE.*SUV|^EQE \d+.*SUV/iu, from: 2023 },
  { car: "items/mercedes-benz/eqe-v295", model: /^EQE ?(?:\d{3}\+?|SEDAN)?(?: 4MATIC\+?)?$|AMG EQE ?\d*(?: 4MATIC\+?)?$/iu, from: 2023 },
  { car: "items/mercedes-benz/eqs-suv-x296", model: /EQS.*SUV/iu, from: 2023 },
  { car: "items/mercedes-benz/glc-x254", model: /\bGLC/iu, from: 2023 },
  { car: "items/mercedes-benz/c-class-206", model: /^C[- ]?CLASS|^C ?300\b|AMG C ?(?:43|63)/iu, from: 2022 },
  { car: "items/mercedes-benz/sl-r232", model: /^(?:AMG )?SL[- ]?(?:CLASS|43|55|63)/iu, from: 2022 },
  { car: "items/mercedes-benz/eqs-v297", model: /^EQS ?(?:\d{3}\+?|SEDAN)?(?: 4MATIC\+?)?$|AMG EQS ?\d*(?: 4MATIC\+?)?$/iu, from: 2022 },
  { car: "items/mercedes-benz/eqb-x243", model: /^EQB/iu, from: 2022 },
  { car: "items/mercedes-benz/gla-h247", model: /\bGLA/iu, from: 2021 },
  { car: "items/mercedes-benz/s-class-223", model: /^S[- ]?CLASS|^S ?(?:500|580|680)\b|AMG S ?63|MAYBACH S/iu, from: 2021 },
  { car: "items/mercedes-benz/gle-w167", model: /\bGLE/iu, from: 2020 },
  { car: "items/mercedes-benz/gls-x167", model: /\bGLS/iu, from: 2020 },
  { car: "items/mercedes-benz/e-class-211", model: /^E[- ]?(?:CLASS|2\d\d|3[025]0|500|55|63)\b/iu, from: 2003, to: 2009 },
  { car: "items/mercedes-benz/a-class-w177", model: /^A[- ]?CLASS|^A ?220\b|AMG A ?35/iu, from: 2019 },
]
