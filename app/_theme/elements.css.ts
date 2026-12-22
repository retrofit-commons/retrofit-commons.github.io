import { globalStyle, style } from "@vanilla-extract/css"

/* Only what no Mantine prop or theme setting can say. The theme uses these, so they must not read it. */

// Addresses and part numbers have no spaces to break at, and would widen a phone's page.
globalStyle("body", { overflowWrap: "break-word" })

// A cell holding a list is read from its top, as are its neighbours.
export const cell = style({ verticalAlign: "top" })

export const wrapped = style({ whiteSpace: "pre-wrap" })
