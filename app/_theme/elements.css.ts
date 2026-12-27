import { globalStyle, style } from "@vanilla-extract/css"

/* Only what no Mantine prop or theme setting can say. The theme imports these, so they must not read it. */

// Addresses and part numbers have no spaces to break at, and would widen a phone's page.
globalStyle("body", { overflowWrap: "break-word" })

// The header is fixed, so a jump to a heading has to stop below it.
globalStyle("html", { scrollPaddingTop: "var(--app-shell-header-height)" })

// A cell holding a list is read from its top, as are its neighbours.
globalStyle("th, td", { verticalAlign: "top" })

// A link among other text must not be told apart by colour alone. Mantine's typography removes the underline, and no theme setting reaches the links within it.
globalStyle("p a[href], li a[href]", { textDecoration: "underline" })

// An address in a list has nowhere to break, and its own inline box would otherwise widen the page.
globalStyle("li", { overflowWrap: "anywhere" })
// A table scrolls sideways, so a column keeps whole words rather than shrinking to fit.
globalStyle("td li", { overflowWrap: "normal" })

// A link is tapped by its box, which this makes at least 24px each way without moving the lines around it. Named by the attribute Mantine gives a link, to outweigh the padding it resets and leave other components' alone.
globalStyle("a[data-underline][href]", { paddingBlock: "0.4rem", paddingInline: "3px", marginInline: "-3px" })

export const wrapped = style({ whiteSpace: "pre-wrap" })
// The typography styles paint inline code, which within a wrapped block would mark each line apart and indent the first.
globalStyle(`${wrapped} code`, { padding: 0, background: "transparent", borderRadius: 0 })

// The default border of an unchecked box or an unfocused list is under 3:1 against its background.
globalStyle('input[type="checkbox"]:not(:checked, :indeterminate), select:not(:focus), input.mantine-TextInput-input:not(:focus)', { borderColor: "var(--mantine-color-dimmed) !important" })

// Each group of rows is a body of its own, and Mantine leaves the last row of a body without a border.
globalStyle("tbody + tbody > tr:first-child > *", { borderTop: "1px solid var(--mantine-color-default-border)" })
