"use client"

import { Box, Checkbox, Group, SegmentedControl, Tabs, VisuallyHidden } from "@mantine/core"
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react"
import { viewPrefix } from "../../src/unit-address.ts"
import { anchor, Heading, type OutlineHeading } from "./heading.tsx"

/** Where the view last chosen is kept in this browser, for an address that names none. */
const storageKey = "view"
const stackedName = "stacked"
const tabsName = "tabs"
const asParam = `${viewPrefix}as`
const tabParam = `${viewPrefix}tab`
const hideParam = `${viewPrefix}hide`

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
  show: (next: Readonly<Partial<State>>) => void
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

interface State {
  stacked: boolean
  chosen: string | undefined
  hidden: readonly string[]
}

/** Puts how the tables are viewed in the address, in place of any fragment, which would otherwise say which tab is open. */
function write({ stacked, chosen, hidden }: Readonly<State>): void {
  const url = new URL(window.location.href)
  url.searchParams.set(asParam, stacked ? stackedName : tabsName)
  if (chosen !== undefined) url.searchParams.set(tabParam, chosen)
  if (hidden.length === 0) url.searchParams.delete(hideParam)
  else url.searchParams.set(hideParam, hidden.join(","))
  url.hash = ""
  window.history.replaceState(window.history.state, "", url)
}

/** Holds the sections of a page as tabs or stacked. The view is kept in the address's query, and a fragment naming a section opens it. */
export function Sections({ sections, children }: Readonly<{ sections: readonly OutlineHeading[]; children: ReactNode }>): ReactNode {
  const [state, setState] = useState<State>({ stacked: false, chosen: sections[0]?.id, hidden: [] })
  const { stacked, chosen, hidden } = state

  // The address is read after mounting so that the built page and the first render agree.
  useEffect(() => {
    if (sections.length < 2) return undefined
    const known = (id: string | null): id is string => sections.some((section) => section.id === id)
    const query = new URLSearchParams(window.location.search)
    const as = query.get(asParam)
    const tab = query.get(tabParam)
    const found: State = { stacked: as === null ? remembered() : as === stackedName, chosen: known(tab) ? tab : sections[0]?.id, hidden: query.get(hideParam)?.split(",") ?? [] }
    setState(found)
    // A view that is not the plain one is written out, so that the address shows what is on the page.
    if (found.stacked && window.location.hash === "") write(found)

    const follow = (): void => {
      const id = window.location.hash.slice(1)
      if (!known(id)) return
      setState((before) => ({ ...before, chosen: id, hidden: before.hidden.filter((each) => each !== id) }))
      // The section is hidden until the choice is drawn.
      window.requestAnimationFrame(() => (document.getElementById(`${id}-tab`) ?? document.getElementById(id))?.scrollIntoView())
    }
    follow()
    window.addEventListener("hashchange", follow)

    return () => { window.removeEventListener("hashchange", follow) }
  }, [sections])

  const show = useCallback<View["show"]>((next) => {
    const after = { ...state, ...next }
    setState(after)
    write(after)
    try {
      window.localStorage.setItem(storageKey, after.stacked ? stackedName : tabsName)
    } catch {
      // The choice then lasts as long as the page.
    }
  }, [state])

  const choose = useCallback((id: string): void => { show({ chosen: id }) }, [show])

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
  const toggle = (id: string): void => { show({ hidden: hidden.includes(id) ? hidden.filter((each) => each !== id) : [...hidden, id] }) }

  const off = sections.filter(({ id }) => hidden.includes(id)).length

  return (
    <div data-pagefind-ignore>
      <Group gap="md" mt="md">
      <SegmentedControl
        size="xs"
        aria-label="How the tables are shown"
        value={stacked ? stackedName : tabsName}
        data={[
          { value: tabsName, label: "Tabs" },
          { value: stackedName, label: "Stacked" },
        ]}
        onChange={(value) => { show({ stacked: value === stackedName }) }}
      />
      {stacked ? <Checkbox size="xs" label="All tables" checked={off === 0} indeterminate={off > 0 && off < sections.length} onChange={() => { show({ hidden: off === 0 ? sections.map(({ id }) => id) : [] }) }} /> : null}
      </Group>
      <Tabs.List aria-label="Sections of this page" aria-multiselectable={stacked ? true : undefined} my="md">
        {sections.map(({ id, value }) => {
          const on = !hidden.includes(id)
          // A tab marks only the one chosen, so while stacked each is marked as switched on or off here.
          const marked = stacked ? { "data-active": on ? true : undefined, "aria-selected": on, tabIndex: 0, onClick: () => { toggle(id) } } : { "aria-controls": `${id}-panel` }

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
    <Box component="section" id={tabbed ? `${id}-panel` : undefined} role={tabbed ? "tabpanel" : undefined} aria-labelledby={tabbed ? `${id}-tab` : undefined} data-tabled={viewed ? true : undefined} data-pagefind-ignore={searched ? undefined : true} display={shown ? undefined : "none"}>
      {tabbed ? <VisuallyHidden component="div">{title}</VisuallyHidden> : title}
      {children}
    </Box>
  )
}
