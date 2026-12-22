"use client"

import type { ReactNode } from "react"
import { Menu as MenuIcon, X } from "lucide-react"
import { useState } from "react"

/** On a narrow screen, opens and closes the navigation and sidebar. */
export function Menu(): ReactNode {
  const [open, setOpen] = useState(false)
  const toggle = (): void => {
    setOpen(!open)
    document.body.classList.toggle("menu-open", !open)
  }

  return (
    <button type="button" className="icon-button menu-button" aria-label="Menu" aria-expanded={open} onClick={toggle}>
      {open ? <X size={20} aria-hidden="true" /> : <MenuIcon size={20} aria-hidden="true" />}
    </button>
  )
}
