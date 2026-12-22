/** A colour scheme choice: "auto" follows the device. */
export type Scheme = "auto" | "light" | "dark"

const following: Readonly<Record<Scheme, Scheme>> = { auto: "light", light: "dark", dark: "auto" }

/** The choice the theme button moves to from the current one. */
export function nextScheme(current: Scheme): Scheme {
  return following[current]
}
