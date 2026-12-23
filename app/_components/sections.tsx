"use client"

import { Tabs, VisuallyHidden } from "@mantine/core"
import { createContext, type ReactNode, use, useCallback, useEffect, useState } from "react"
import { anchor, Heading, type OutlineHeading } from "./heading.tsx"

/** The sections shown as tabs, or none where a page has too few to choose between. Any other section is on the page as it is. */
const Tabbed = createContext<readonly OutlineHeading[]>([])

/** Holds the sections of a page as tabs, the open one named by the address's fragment. */
export function Sections({ sections, children }: Readonly<{ sections: readonly OutlineHeading[]; children: ReactNode }>): ReactNode {
  const [chosen, setChosen] = useState(sections[0]?.id)

  useEffect(() => {
    const read = (): void => {
      const id = window.location.hash.slice(1)
      if (!sections.some((section) => section.id === id)) return
      setChosen(id)
      // The panel is hidden until the choice is drawn, so the tabs are what can be scrolled to.
      window.requestAnimationFrame(() => document.getElementById(`${id}-tab`)?.scrollIntoView())
    }
    read()
    window.addEventListener("hashchange", read)

    return () => { window.removeEventListener("hashchange", read) }
  }, [sections])

  const choose = useCallback((id: string | null): void => {
    if (id === null) return
    setChosen(id)
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#${id}`)
  }, [])

  if (sections.length < 2) return children

  return (
    <Tabbed value={sections}>
      {/* Left to React's Activity, a closed panel would not be in the page as built, where search reads it. */}
      <Tabs value={chosen} onChange={choose} keepMountedMode="display-none">
        {children}
      </Tabs>
    </Tabbed>
  )
}

export function SectionList(): ReactNode {
  const sections = use(Tabbed)

  return sections.length === 0 ? null : (
    <Tabs.List aria-label="Sections of this page" my="md" data-pagefind-ignore>
      {sections.map(({ id, value }) => (
        <Tabs.Tab key={id} id={`${id}-tab`} value={id} data-section={id}>
          {value}
        </Tabs.Tab>
      ))}
    </Tabs.List>
  )
}

/** One section under its heading. As a tab's panel, the tab shows the name and the heading is left for search and screen readers. */
export function Section({ heading, searched = true, children }: Readonly<{ heading: string; searched?: boolean; children: ReactNode }>): ReactNode {
  const tabbed = use(Tabbed).some(({ id }) => id === anchor(heading))
  const ignore = searched ? undefined : true
  const title = <Heading text={heading} />
  if (!tabbed) return (
    <section data-pagefind-ignore={ignore}>
      {title}
      {children}
    </section>
  )

  return (
    <Tabs.Panel value={anchor(heading)} data-pagefind-ignore={ignore}>
      <VisuallyHidden component="div">{title}</VisuallyHidden>
      {children}
    </Tabs.Panel>
  )
}
