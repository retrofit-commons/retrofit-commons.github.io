"use client"

import { ActionIcon, Checkbox, Chip, createTheme, type CSSVariablesResolver, localStorageColorSchemeManager, SegmentedControl, Table, TableOfContents, Tooltip } from "@mantine/core"
import { colorSchemeKey } from "./scheme.ts"
import "./elements.css.ts"

export const theme = createTheme({
  primaryColor: "indigo",
  components: {
    ActionIcon: ActionIcon.extend({ defaultProps: { variant: "subtle", color: "gray", size: "lg" } }),
    // A tick box is tapped by its label, which at the small size is shorter than a tap needs.
    Checkbox: Checkbox.extend({ styles: { body: { alignItems: "center" }, label: { paddingBlock: 5 } } }),
    // A variant's name can be longer than a phone is wide.
    SegmentedControl: SegmentedControl.extend({ styles: { label: { minHeight: 24 } } }),
    Chip: Chip.extend({ styles: { label: { height: "auto", minHeight: "var(--chip-size)", whiteSpace: "normal" } } }),
    Table: Table.extend({ defaultProps: { withTableBorder: true, withColumnBorders: true } }),
    // White on the default shade of the current section does not meet WCAG AA.
    TableOfContents: TableOfContents.extend({ defaultProps: { color: "indigo.7" } }),
    Tooltip: Tooltip.extend({ defaultProps: { withArrow: true } }),
  },
})

/** Mantine's light link and filled colours and both its dimmed text colours are too faint to meet WCAG AA, so each is a step stronger. Changing the primary shade instead would write every colour's variables into every page. */
export const variables: CSSVariablesResolver = (current) => ({ variables: {}, light: { "--mantine-color-anchor": current.colors.indigo[7], "--mantine-color-indigo-filled": current.colors.indigo[7], "--mantine-color-indigo-filled-hover": current.colors.indigo[8], "--mantine-color-dimmed": current.colors.gray[7] }, dark: { "--mantine-color-dimmed": current.colors.dark[1] } })

export const colorSchemeManager = localStorageColorSchemeManager({ key: colorSchemeKey })
