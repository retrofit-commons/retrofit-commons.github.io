"use client"

import type { ReactNode } from "react"
import { Moon, Sun } from "lucide-react"
import { themeKey } from "./theme.ts"

export function ThemeToggle(): ReactNode {
  const toggle = (): void => {
    const root = document.documentElement
    const dark = root.dataset.theme === undefined ? window.matchMedia("(prefers-color-scheme: dark)").matches : root.dataset.theme === "dark"
    const chosen = dark ? "light" : "dark"
    root.dataset.theme = chosen
    try {
      localStorage.setItem(themeKey, chosen)
    } catch {
      // Storage refused: the choice lasts for this page only.
    }
  }

  return (
    <button type="button" className="icon-button" aria-label="Switch between light and dark" onClick={toggle}>
      <Sun className="only-dark" size={18} aria-hidden="true" />
      <Moon className="only-light" size={18} aria-hidden="true" />
    </button>
  )
}
