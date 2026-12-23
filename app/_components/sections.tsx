"use client"

import { Chip, Group, SegmentedControl, Tabs, VisuallyHidden } from "@mantine/core"
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react"
import { anchor, Heading, type OutlineHeading } from "./heading.tsx"

/** Where the view last chosen is kept in this browser, for an address that names none. */
const storageKey = "view"
const stackedName = "stacked"
const asParam = "view.as"
const hideParam = "view.hide"

interface View {
  /** The sections that can be tabs, or none where a page has too few to choose between. Any other section is on the page as it is. */
  sections: readonly OutlineHeading[]
  /** Whether the sections are one below another, not one to a tab. */
  stacked: boolean
  /** The sections switched off while stacked. */
  hidden: readonly string[]
  show: (next: Readonly<{ stacked: boolean; hidden: readonly string[] }>) => void
}

const Viewed = createContext<View>({ sections: [], stacked: false, hidden: [], show: () => undefined })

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

  const choose = useCallback((id: string | null): void => {
    if (id === null) return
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

  const view = useMemo(() => ({ sections, stacked, hidden, show }), [sections, stacked, hidden, show])

  if (sections.length < 2) return children

  return (
    <Viewed value={view}>
      {/* Left to React's Activity, a closed panel would not be in the page as built, where search reads it. */}
      <Tabs value={chosen} onChange={choose} keepMountedMode="display-none">
        {children}
      </Tabs>
    </Viewed>
  )
}

/** The choice of view, and the sections' names: tabs to pick one, or switches for each while stacked. */
export function SectionList(): ReactNode {
  const { sections, stacked, hidden, show } = use(Viewed)
  if (sections.length === 0) return null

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
      {stacked ? (
        <Chip.Group multiple value={sections.map(({ id }) => id).filter((id) => !hidden.includes(id))} onChange={(on) => { show({ stacked, hidden: sections.map(({ id }) => id).filter((id) => !on.includes(id)) }) }}>
          <Group gap="xs" my="md" role="group" aria-label="Tables shown">
            {sections.map(({ id, value }) => (
              <Chip key={id} value={id} size="sm">
                {value}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
      ) : (
        <Tabs.List aria-label="Sections of this page" my="md">
          {sections.map(({ id, value }) => (
            <Tabs.Tab key={id} id={`${id}-tab`} value={id} data-section={id}>
              {value}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      )}
    </div>
  )
}

/** One section under its heading. As a tab's panel, the tab shows the name and the heading is left for search and screen readers. */
export function Section({ heading, searched = true, children }: Readonly<{ heading: string; searched?: boolean; children: ReactNode }>): ReactNode {
  const { sections, stacked, hidden } = use(Viewed)
  const id = anchor(heading)
  const viewed = sections.some((section) => section.id === id)
  const ignore = searched ? undefined : true
  const title = <Heading text={heading} />
  if (!viewed || stacked) return (
    <section data-tabled={viewed ? true : undefined} data-pagefind-ignore={ignore} hidden={viewed && hidden.includes(id)}>
      {title}
      {children}
    </section>
  )

  return (
    <Tabs.Panel value={id} data-tabled data-pagefind-ignore={ignore}>
      <VisuallyHidden component="div">{title}</VisuallyHidden>
      {children}
    </Tabs.Panel>
  )
}
