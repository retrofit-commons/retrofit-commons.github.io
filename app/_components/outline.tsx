"use client"

import type { ReactNode } from "react"
import { useEffect, useState } from "react"

/** The headings of the page being read. They are read from the page, so it needs no second list of them. */
export function Outline(): ReactNode {
  const [headings, setHeadings] = useState<{ id: string; text: string }[]>([])
  useEffect(() => {
    setHeadings([...document.querySelectorAll("article h2[id]")].map((heading) => ({ id: heading.id, text: heading.textContent })))
  }, [])
  if (headings.length < 2) return null

  return (
    <nav className="outline" aria-label="On this page">
      <p>On this page</p>
      <ul>
        {headings.map(({ id, text }) => (
          <li key={id}>
            <a href={`#${id}`}>{text}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
