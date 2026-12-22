"use client"

import { Loader, Text } from "@mantine/core"
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react"
import { tables } from "../../src/derive.ts"
import { revive } from "../../src/host-data.ts"
import type { Model } from "../../src/model.ts"
import { hostFile } from "../../src/unit-address.ts"
import { groupsOf, narrow, pick, query } from "../../src/unit.ts"
import { hostAttribute } from "./carry-unit.tsx"
import { Heading, headingsChanged } from "./heading.tsx"
import { Tables } from "./tables.tsx"
import { UnitBar } from "./unit-bar.tsx"

/** The choices a host offers, and the tables of one of its pages narrowed by what is chosen. */
export function HostTables({ host, id, headings }: Readonly<{ host: string; id: string; headings: readonly string[] }>): ReactNode {
  const [model, setModel] = useState<Model>()
  const [failed, setFailed] = useState(false)
  const [chosen, setChosen] = useState<readonly string[]>([])

  useEffect(() => {
    document.documentElement.setAttribute(hostAttribute, host)
    const load = async (): Promise<void> => {
      const response = await fetch(hostFile(host))
      if (!response.ok) throw new Error(`${hostFile(host)}: ${String(response.status)}`)
      const found = revive(await response.json())
      // The address is read once the choices it names are known.
      setChosen(pick(groupsOf(found, host), new URLSearchParams(window.location.search)))
      setModel(found)
    }
    load().catch((error: unknown) => {
      setFailed(true)
      throw error
    })

    return () => { document.documentElement.removeAttribute(hostAttribute) }
  }, [host])

  const groups = useMemo(() => (model === undefined ? [] : groupsOf(model, host)), [model, host])
  const unit = useMemo(() => (model === undefined ? undefined : narrow(model, id, chosen)), [model, id, chosen])
  const found = useMemo(() => (unit === undefined ? [] : tables(unit.model, unit.at)), [unit])

  useEffect(() => {
    window.dispatchEvent(new Event(headingsChanged))
  }, [found])

  // The tables push the sections down as they arrive, so a link to a section is followed again once they are in.
  useEffect(() => {
    if (model !== undefined) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [model])

  const choose = useCallback(
    (next: readonly string[]): void => {
      setChosen(next)
      const url = new URL(window.location.href)
      const kept = [...url.searchParams].filter(([key]) => key !== "of" && !groups.some((group) => group.key === key))
      const written = [query(groups, next), new URLSearchParams(kept).toString()].filter((part) => part !== "").join("&")
      window.history.replaceState(window.history.state, "", `${url.pathname}${written === "" ? "" : `?${written}`}${url.hash}`)
    },
    [groups],
  )

  // The headings are drawn from the start, so that the outline and links to a section hold while the tables load.
  const waiting = headings.map((heading) => <Heading key={heading} text={heading} />)
  if (failed) return (
    <>
      <Text my="md">The tables could not be loaded. Read the page again with a connection.</Text>
      {waiting}
    </>
  )
  if (model === undefined || unit === undefined) return (
    <>
      <Loader my="md" aria-label="Loading the tables" />
      {waiting}
    </>
  )

  return (
    <>
      <UnitBar model={model} id={id} host={host} groups={groups} chosen={chosen} unit={unit} onChoose={choose} />
      <Tables tables={found} />
    </>
  )
}
