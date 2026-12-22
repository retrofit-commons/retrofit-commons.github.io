import { themeToVars } from "@mantine/vanilla-extract"
import { style } from "@vanilla-extract/css"
import { theme } from "./theme.ts"

const vars = themeToVars(theme)

/** The site's name and sections read as text, not as links within it. Mantine's colour prop cannot be undone for the current page alone. */
export const plain = style({ color: vars.colors.text })
