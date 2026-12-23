"use client"

import { Loader, Text } from "@mantine/core"
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react"
import { tables } from "../../src/derive.ts"
import { revive } from "../../src/host-data.ts"
import type { Model } from "../../src/model.ts"
import { hostFile } from "../../src/unit-address.ts"
import { fixedBy, groupsOf, narrow, pick, query } from "../../src/unit.ts"
import { hostAttribute, ownAttribute } from "./carry-unit.tsx"
import { Heading, headingsChanged } from "./heading.tsx"
import { Switcher } from "./switcher.tsx"
import { Tables } from "./tables.tsx"
import { UnitBar } from "./unit-bar.tsx"

/** The page's address with the choices in their fixed order and its tables' own parameters, and nothing else. */
function addressOf(url: URL, groups: ReturnType<typeof groupsOf>, chosen: readonly string[]): string {
  const own = [...url.searchParams].filter(([key]) => key.includes("."))
  const written = [query(groups, chosen), new URLSearchParams(own).toString()].filter((part) => part !== "").join("&")

  return `${url.pathname}${written === "" ? "" : `?${written}`}${url.hash}`
}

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
      // The first page read loads before the worker can see it, so its host's file is put with the others here.
      if ("caches" in window && navigator.serviceWorker.controller === null) void caches.open("units").then(async (cache) => cache.add(hostFile(host)))
      // The address is read once the choices it names are known.
      const groups = groupsOf(found, host)
      const url = new URL(window.location.href)
      const picked = pick(groups, url.searchParams)
      window.history.replaceState(window.history.state, "", addressOf(url, groups, picked))
      setChosen(picked)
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
  useEffect(() => {
    if (model === undefined) return undefined
    document.documentElement.setAttribute(ownAttribute, query(groups, fixedBy(model, id)))

    return () => { document.documentElement.removeAttribute(ownAttribute) }
  }, [model, groups, id])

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
      window.history.replaceState(window.history.state, "", addressOf(new URL(window.location.href), groups, next))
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
      {model.nodes.get(id)?.type === "configuration" ? <Switcher model={model} id={id} /> : null}
      <UnitBar model={model} id={id} host={host} groups={groups} chosen={chosen} unit={unit} onChoose={choose} />
      <Tables tables={found} />
    </>
  )
}
