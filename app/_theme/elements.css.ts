import { globalStyle, style } from "@vanilla-extract/css"

/* Only what no Mantine prop or theme setting can say. The theme imports these, so they must not read it. */

// Addresses and part numbers have no spaces to break at, and would widen a phone's page.
globalStyle("body", { overflowWrap: "break-word" })

// A cell holding a list is read from its top, as are its neighbours.
globalStyle("th, td", { verticalAlign: "top" })

export const wrapped = style({ whiteSpace: "pre-wrap" })
