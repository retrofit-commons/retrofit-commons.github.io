"use client"

import { ActionIcon, Anchor, createTheme, type CSSVariablesResolver, localStorageColorSchemeManager, Table, TableOfContents, Tooltip } from "@mantine/core"
import { colorSchemeKey } from "./scheme.ts"
import "./elements.css.ts"

export const theme = createTheme({
  primaryColor: "indigo",
  components: {
    ActionIcon: ActionIcon.extend({ defaultProps: { variant: "subtle", color: "gray", size: "lg" } }),
    // A link among other text must not be told apart by colour alone.
    Anchor: Anchor.extend({ defaultProps: { underline: "always" } }),
    Table: Table.extend({ defaultProps: { withTableBorder: true, withColumnBorders: true } }),
    // White on the default shade of the current section does not meet WCAG AA.
    TableOfContents: TableOfContents.extend({ defaultProps: { color: "indigo.7" } }),
    Tooltip: Tooltip.extend({ defaultProps: { withArrow: true } }),
  },
})

/** Mantine's light link colour is too faint on white to meet WCAG AA, so it is one step darker. Changing the primary shade instead would write every colour's variables into every page. */
export const variables: CSSVariablesResolver = (current) => ({ variables: {}, light: { "--mantine-color-anchor": current.colors.indigo[7] }, dark: {} })

export const colorSchemeManager = localStorageColorSchemeManager({ key: colorSchemeKey })
