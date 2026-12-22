"use client"

import { ActionIcon, useMantineColorScheme } from "@mantine/core"
import { useMounted } from "@mantine/hooks"
import { Moon, Sun, SunMoon } from "lucide-react"
import type { ReactNode } from "react"
import { nextScheme, type Scheme } from "../../src/theme-cycle.ts"

const icons: Readonly<Record<Scheme, typeof Sun>> = { auto: SunMoon, light: Sun, dark: Moon }

/** Cycles the colour scheme and shows the current choice. */
export function ThemeToggle(): ReactNode {
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  // The stored choice is unknown when the page is built, so the first render matches the built one.
  const current = useMounted() ? colorScheme : "auto"
  const next = nextScheme(current)
  const label = `Theme: ${current}. Switch to ${next}`
  const Icon = icons[current]

  return (
    <ActionIcon aria-label={label} title={label} onClick={() => { setColorScheme(next) }}>
      <Icon size={18} aria-hidden="true" />
    </ActionIcon>
  )
}
