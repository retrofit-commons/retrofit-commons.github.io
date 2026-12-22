"use client"

import { ActionIcon, Box, useComputedColorScheme, useMantineColorScheme } from "@mantine/core"
import { Moon, Sun } from "lucide-react"
import type { ReactNode } from "react"

export function ThemeToggle(): ReactNode {
  const { setColorScheme } = useMantineColorScheme()
  const scheme = useComputedColorScheme("light", { getInitialValueInEffect: true })

  return (
    <ActionIcon aria-label="Switch between light and dark" onClick={() => { setColorScheme(scheme === "dark" ? "light" : "dark") }}>
      <Box lightHidden>
        <Sun size={18} aria-hidden="true" />
      </Box>
      <Box darkHidden>
        <Moon size={18} aria-hidden="true" />
      </Box>
    </ActionIcon>
  )
}
