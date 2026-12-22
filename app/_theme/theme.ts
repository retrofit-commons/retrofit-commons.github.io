"use client"

import { ActionIcon, createTheme, type CSSVariablesResolver, localStorageColorSchemeManager, NavLink, Table, Tooltip } from "@mantine/core"
import { colorSchemeKey } from "./scheme.ts"
import { cell } from "./elements.css.ts"

export const theme = createTheme({
  primaryColor: "indigo",
  components: {
    ActionIcon: ActionIcon.extend({ defaultProps: { variant: "subtle", color: "gray", size: "lg" } }),
    NavLink: NavLink.extend({ defaultProps: { py: 4 } }),
    Table: Table.extend({ defaultProps: { withTableBorder: true, withColumnBorders: true }, classNames: { th: cell, td: cell } }),
    Tooltip: Tooltip.extend({ defaultProps: { withArrow: true } }),
  },
})

/** Mantine's light link colour is too faint on white to meet WCAG AA, so it is one step darker. Changing the primary shade instead would write every colour's variables into every page. */
export const variables: CSSVariablesResolver = (current) => ({ variables: {}, light: { "--mantine-color-anchor": current.colors.indigo[7] }, dark: {} })

export const colorSchemeManager = localStorageColorSchemeManager({ key: colorSchemeKey })
