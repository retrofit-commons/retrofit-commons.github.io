"use client"

import { MantineProvider } from "@mantine/core"
import type { ReactNode } from "react"
import { colorSchemeManager, theme, variables } from "./theme.ts"

export function Providers({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return (
    // Static class names are for styling from outside, which nothing does, and they would be repeated on every element of every page.
    <MantineProvider theme={theme} cssVariablesResolver={variables} colorSchemeManager={colorSchemeManager} defaultColorScheme="auto" withStaticClasses={false}>
      {children}
    </MantineProvider>
  )
}
