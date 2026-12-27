import { themeToVars } from "@mantine/vanilla-extract"
import { style } from "@vanilla-extract/css"
import { theme } from "./theme.ts"

const vars = themeToVars(theme)

/** The site's name and sections read as text, not as links within it. Mantine's colour prop cannot be undone for the current page alone. */
export const plain = style({ color: vars.colors.text })

/** A closed menu on a narrow screen is only moved off it by Mantine, so it is hidden too, to keep its links from the keyboard and screen readers. */
export const closedMenu = style({ "@media": { "(max-width: 61.99em)": { visibility: "hidden", transitionProperty: "transform, visibility" } } })

/** Off the screen until the keyboard reaches it. */
export const skipLink = style({ position: "fixed", left: vars.spacing.xs, top: "-10rem", zIndex: 1000, padding: vars.spacing.xs, background: vars.colors.body, selectors: { "&:focus": { top: vars.spacing.xs } } })
