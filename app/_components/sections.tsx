"use client"

import { Box, SegmentedControl, Tabs, VisuallyHidden } from "@mantine/core"
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react"
import { anchor, Heading, type OutlineHeading } from "./heading.tsx"

/** Where the view last chosen is kept in this browser, for an address that names none. */
const storageKey = "view"
const stackedName = "stacked"
const asParam = "view.as"
const hideParam = "view.hide"

interface View {
  /** The section shown where they are one to a tab. */
  chosen: string | undefined
  choose: (id: string) => void
  /** The sections that can be tabs, or none where a page has too few to choose between. Any other section is on the page as it is. */
  sections: readonly OutlineHeading[]
  /** Whether the sections are one below another, not one to a tab. */
  stacked: boolean
  /** The sections switched off while stacked. */
  hidden: readonly string[]
  show: (next: Readonly<{ stacked: boolean; hidden: readonly string[] }>) => void
}

const Viewed = createContext<View>({ chosen: undefined, choose: () => undefined, sections: [], stacked: false, hidden: [], show: () => undefined })

function remembered(): boolean {
  try {
    return window.localStorage.getItem(storageKey) === stackedName
  } catch {
    // Storage may be refused.
    return false
  }
}

/** Holds the sections of a page as tabs or stacked. The open tab is named by the address's fragment, and a stacked view by its query. */
export function Sections({ sections, children }: Readonly<{ sections: readonly OutlineHeading[]; children: ReactNode }>): ReactNode {
  const [chosen, setChosen] = useState(sections[0]?.id)
  const [stacked, setStacked] = useState(false)
  const [hidden, setHidden] = useState<readonly string[]>([])

  // The address is read after mounting so that the built page and the first render agree.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    setStacked(query.get(asParam) === stackedName || remembered())
    setHidden(query.get(hideParam)?.split(",") ?? [])
  }, [])

  useEffect(() => {
    const read = (): void => {
      const id = window.location.hash.slice(1)
      if (!sections.some((section) => section.id === id)) return
      setChosen(id)
      setHidden((before) => before.filter((each) => each !== id))
      // The section is hidden until the choice is drawn.
      window.requestAnimationFrame(() => (document.getElementById(`${id}-tab`) ?? document.getElementById(id))?.scrollIntoView())
    }
    read()
    window.addEventListener("hashchange", read)

    return () => { window.removeEventListener("hashchange", read) }
  }, [sections])

  const choose = useCallback((id: string): void => {
    setChosen(id)
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#${id}`)
  }, [])

  const show = useCallback<View["show"]>((next) => {
    setStacked(next.stacked)
    setHidden(next.hidden)
    const url = new URL(window.location.href)
    url.searchParams.delete(asParam)
    url.searchParams.delete(hideParam)
    if (next.stacked) url.searchParams.set(asParam, stackedName)
    if (next.stacked && next.hidden.length > 0) url.searchParams.set(hideParam, next.hidden.join(","))
    window.history.replaceState(window.history.state, "", url)
    try {
      window.localStorage.setItem(storageKey, next.stacked ? stackedName : "tabs")
    } catch {
      // The choice then lasts as long as the page.
    }
  }, [])

  const view = useMemo(() => ({ chosen, choose, sections, stacked, hidden, show }), [chosen, choose, sections, stacked, hidden, show])

  if (sections.length < 2) return children

  return (
    <Viewed value={view}>
      {/* Stacked, a click switches its own table on or off, so there is no one tab to choose, nor to follow the focus. */}
      <Tabs value={stacked ? null : (chosen ?? null)} onChange={(id) => { if (!stacked && id !== null) choose(id) }} activateTabWithKeyboard={!stacked}>
        {children}
      </Tabs>
    </Viewed>
  )
}

/** The choice of view, and a tab for each section: one is picked, or while stacked each is switched on and off. */
export function SectionList(): ReactNode {
  const { sections, stacked, hidden, show } = use(Viewed)
  if (sections.length === 0) return null
  const toggle = (id: string): void => { show({ stacked, hidden: hidden.includes(id) ? hidden.filter((each) => each !== id) : [...hidden, id] }) }

  return (
    <div data-pagefind-ignore>
      <SegmentedControl
        size="xs"
        mt="md"
        aria-label="How the tables are shown"
        value={stacked ? stackedName : "tabs"}
        data={[
          { value: "tabs", label: "Tabs" },
          { value: stackedName, label: "Stacked" },
        ]}
        onChange={(value) => { show({ stacked: value === stackedName, hidden }) }}
      />
      <Tabs.List aria-label="Sections of this page" aria-multiselectable={stacked ? true : undefined} my="md">
        {sections.map(({ id, value }) => {
          const on = !hidden.includes(id)
          // A tab marks only the one chosen, so while stacked each is marked as switched on or off here.
          const marked = stacked ? { "data-active": on ? true : undefined, "aria-selected": on, tabIndex: 0, onClick: () => { toggle(id) } } : {}

          return (
            <Tabs.Tab key={id} id={`${id}-tab`} value={id} data-section={id} {...marked}>
              {value}
            </Tabs.Tab>
          )
        })}
      </Tabs.List>
    </div>
  )
}

/** One section under its heading. Shown one to a tab, the tab shows the name and the heading is left for search and screen readers. */
export function Section({ heading, searched = true, children }: Readonly<{ heading: string; searched?: boolean; children: ReactNode }>): ReactNode {
  const { chosen, sections, stacked, hidden } = use(Viewed)
  const id = anchor(heading)
  const viewed = sections.some((section) => section.id === id)
  const tabbed = viewed && !stacked
  const shown = !viewed || (stacked ? !hidden.includes(id) : chosen === id)
  const title = <Heading text={heading} />

  return (
    // Hidden by its style, so that search still reads it from the page as built.
    <Box component="section" data-tabled={viewed ? true : undefined} data-pagefind-ignore={searched ? undefined : true} display={shown ? undefined : "none"}>
      {tabbed ? <VisuallyHidden component="div">{title}</VisuallyHidden> : title}
      {children}
    </Box>
  )
}
