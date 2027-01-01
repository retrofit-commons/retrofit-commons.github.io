"use client"

import { type ReactNode, useEffect, useState } from "react"

/**
 * What only works with JavaScript, drawn once the page is in the browser: every page would otherwise carry its markup, which takes the built site towards GitHub Pages' size limit.
 * `room` is drawn in its place until then, so that what is beside it does not move.
 */
export function InBrowser({ children, room = null }: Readonly<{ children: ReactNode; room?: ReactNode }>): ReactNode {
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  return mounted ? children : room
}
