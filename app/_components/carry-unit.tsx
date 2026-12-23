"use client"

import type { ReactNode } from "react"
import { useEffect } from "react"
import { carried } from "../../src/unit-address.ts"

/** The attribute of the document's root that names the host of the page being read. */
export const hostAttribute = "data-host"
/** The attribute that holds the query of what that page is itself of. */
export const ownAttribute = "data-unit"

/** Carries the chosen unit along every link followed within the site. */
export function CarryUnit({ keys }: Readonly<{ keys: readonly string[] }>): ReactNode {
  useEffect(() => {
    // The link's address is rewritten as it is followed, so that opening it in a new tab carries the choices too.
    const carry = (event: Event): void => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null
      if (!(link instanceof HTMLAnchorElement) || link.origin !== window.location.origin || link.getAttribute("href")?.startsWith("#") === true) return
      const host = document.documentElement.getAttribute(hostAttribute) ?? undefined
      const own = document.documentElement.getAttribute(ownAttribute) ?? ""
      const next = carried(new URL(window.location.href), new URL(link.href), { host, keys, own })
      if (next.href !== link.href) link.href = `${next.pathname}${next.search}${next.hash}`
    }
    document.addEventListener("pointerdown", carry, true)
    document.addEventListener("keydown", carry, true)

    return () => {
      document.removeEventListener("pointerdown", carry, true)
      document.removeEventListener("keydown", carry, true)
    }
  }, [keys])

  return null
}
