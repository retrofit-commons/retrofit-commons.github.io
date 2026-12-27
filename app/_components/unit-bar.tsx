"use client"

import { Alert, Anchor, Button, Chip, Group, Input, MultiSelect, Popover, Select, Stack, Text, Textarea, TextInput } from "@mantine/core"
import { Bookmark, ClipboardPaste, TriangleAlert, Trash2 } from "lucide-react"
import { type ReactNode, useState } from "react"
import { labelOf } from "../../src/label.ts"
import type { Model } from "../../src/model.ts"
import { type SavedUnit, savedUnits } from "../../src/unit-address.ts"
import { askedOn, type Group as Choices, pastedOptions, savedAddress, type Unit } from "../../src/unit.ts"
import { listed } from "../../src/exclusion.ts"
import { Phrase } from "./phrase.tsx"

/** As many choices as read at a glance as chips; more are searched in a list. */
const mostChips = 6

const storageKey = "units"

function stored(): SavedUnit[] {
  try {
    return savedUnits(window.localStorage.getItem(storageKey))
  } catch {
    // Storage may be refused, or hold what another version wrote.
    return []
  }
}

interface Props {
  model: Model
  id: string
  host: string
  groups: readonly Choices[]
  chosen: readonly string[]
  unit: Unit
  onChoose: (chosen: readonly string[]) => void
  /** What the choices are for, said above them. */
  hint?: string
}

/** The named addresses kept in this browser. */
function Saved({ id, host, groups, chosen }: Readonly<Pick<Props, "id" | "host" | "groups" | "chosen">>): ReactNode {
  const [units, setUnits] = useState<readonly SavedUnit[]>([])
  const [name, setName] = useState("")
  const keep = (next: readonly SavedUnit[]): void => {
    setUnits(next)
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // The list then lasts as long as the page.
    }
  }
  const save = (): void => {
    keep([...stored().filter((unit) => unit.name !== name), { name, address: savedAddress(id, groups, chosen) }])
    setName("")
  }

  const [opened, setOpened] = useState(false)

  return (
    <Popover opened={opened} onChange={setOpened} trapFocus>
      <Popover.Target>
        <Button variant="default" size="xs" leftSection={<Bookmark size={14} aria-hidden="true" />} onClick={() => { setUnits(stored()); setOpened(!opened) }}>
          Saved units
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        {units.map((unit) => (
          <Group key={unit.name} gap={4} wrap="nowrap">
            <Anchor href={unit.address} size="sm">
              {unit.name}
            </Anchor>
            <Button variant="subtle" color="gray" size="compact-xs" aria-label={`Forget ${unit.name}`} onClick={() => { keep(units.filter((each) => each !== unit)) }}>
              <Trash2 size={14} aria-hidden="true" />
            </Button>
          </Group>
        ))}
        {units.length === 0 ? <Text size="sm">None saved in this browser</Text> : null}
        {chosen.length === 0 && id === host ? null : (
          <Group gap={4} mt="xs" wrap="nowrap">
            <TextInput size="xs" aria-label="Name of this unit" placeholder="Name this unit" value={name} onChange={(event) => { setName(event.currentTarget.value) }} />
            <Button size="compact-sm" disabled={name === ""} onClick={save}>
              Save
            </Button>
          </Group>
        )}
      </Popover.Dropdown>
    </Popover>
  )
}

const takenWords = (count: number): string => (count === 0 ? "None of those codes is recorded here." : `Found and chose ${String(count)} recorded ${count === 1 ? "code" : "codes"}. Anything else was ignored.`)

/** Fills the options from pasted text, keeping only the codes the host records. The text itself is dropped. */
function Paste({ groups, chosen, onChoose }: Readonly<Pick<Props, "groups" | "chosen" | "onChoose">>): ReactNode {
  const [text, setText] = useState("")
  const [opened, setOpened] = useState(false)
  const [taken, setTaken] = useState<number>()
  const take = (): void => {
    const found = pastedOptions(groups, text)
    onChoose([...new Set([...chosen, ...found])])
    setText("")
    setTaken(found.length)
  }

  return (
    <Popover opened={opened} onChange={setOpened} width="20rem" trapFocus>
      <Popover.Target>
        <Button variant="default" size="xs" leftSection={<ClipboardPaste size={14} aria-hidden="true" />} onClick={() => { setTaken(undefined); setOpened(!opened) }}>
          Paste option codes
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <Textarea autosize minRows={3} maxRows={8} aria-label="Option codes" placeholder="Codes from a data card or vehicle order" value={text} onChange={(event) => { setTaken(undefined); setText(event.currentTarget.value) }} />
          <Text size="xs" c="dimmed">
            Only codes recorded here are taken. Nothing else you paste is kept, and no VIN.
          </Text>
          <Button size="xs" onClick={take}>
            Use these codes
          </Button>
          {/* Only how many were taken: the text may hold a VIN. */}
          <Text size="xs" role="status">
            {taken === undefined ? "" : takenWords(taken)}
          </Text>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  )
}

export function UnitBar({ model, id, host, groups, chosen, unit, onChoose, hint }: Readonly<Props>): ReactNode {
  const page = model.nodes.get(id)
  const fixedPaths = new Set(page?.owner === undefined ? [] : page.type === "configuration" ? listed(page) : [id])
  const asked = askedOn(model, id, groups)
  const set = (group: Choices, paths: readonly string[]): void => {
    const own = new Set(group.choices.map(({ path }) => path))
    onChoose([...chosen.filter((path) => !own.has(path)), ...paths])
  }
  const had = [...fixedPaths, ...chosen, ...unit.inferred]
  // A label follows from what else is had, so one that an option changes is worded afresh.
  const label = (path: string): string => {
    const choice = groups.flatMap((group) => group.choices).find((each) => each.path === path)
    const now = labelOf(model, path, had)

    return now === labelOf(model, path) ? (choice?.label ?? now) : now
  }
  const { clash, configuration, inferred, unrecorded } = unit
  // What a choice makes of a part the page or the choices already have.
  const changed = [...fixedPaths, ...chosen, ...unit.inferred].filter((path) => labelOf(model, path, had) !== labelOf(model, path))
  if (asked.length === 0) return null

  return (
    <Stack gap="xs" my="md" data-pagefind-ignore>
      {hint === undefined ? null : <Text size="sm">{hint}</Text>}
      <Group gap="md" align="flex-start">
        {asked.map((group) => {
          const picked = group.choices.filter(({ path }) => chosen.includes(path)).map(({ path }) => path)
          if (group.many) {
            return <MultiSelect key={group.key} size="xs" miw="16rem" label={group.name} searchable clearable limit={50} data={group.choices.map((choice) => ({ value: choice.path, label: choice.label }))} value={picked} onChange={(next) => { set(group, next) }} />
          }
          if (group.choices.length > mostChips) {
            return <Select key={group.key} size="xs" label={group.name} searchable clearable data={group.choices.map((choice) => ({ value: choice.path, label: choice.label }))} value={picked[0] ?? null} onChange={(next) => { set(group, next === null ? [] : [next]) }} />
          }

          return (
            <Input.Wrapper key={group.key} size="xs" label={group.name} labelElement="div">
              <Group gap="xs" role="group" aria-label={group.name}>
                {group.choices.map((choice) => (
                  <Chip key={choice.path} size="sm" checked={picked.includes(choice.path)} onChange={(checked) => { set(group, checked ? [choice.path] : []) }}>
                    {choice.label}
                  </Chip>
                ))}
              </Group>
            </Input.Wrapper>
          )
        })}
      </Group>
      <Group gap="xs">
        {/* A host with no recorded option codes has nothing a paste could choose. */}
        {groups.some((group) => group.many && group.key === "options") ? <Paste groups={groups} chosen={chosen} onChoose={onChoose} /> : null}
        <Saved id={id} host={host} groups={groups} chosen={chosen} />
        {chosen.length === 0 ? null : (
          <Button variant="subtle" size="xs" onClick={() => { onChoose([]) }}>
            Clear
          </Button>
        )}
      </Group>
      {/* Always on the page, so that a screen reader hears what a choice leads to. */}
      <Stack gap="xs" role="status">
        {changed.length === 0 ? null : <Text size="sm">With your choices: {changed.map((path) => `${model.nodes.get(path)?.name ?? path} is ${labelOf(model, path, had)}`).join(", ")}</Text>}
        {unrecorded ? <Text size="sm">No recorded configuration has all of these.</Text> : null}
        {inferred.length === 0 ? null : <Text size="sm">Follows from your choices: {inferred.map((path) => label(path)).join(", ")}</Text>}
        {configuration === undefined || configuration === id ? null : (
          <Text size="sm">
            <Anchor href={`/${configuration}`} inherit>
              The one recorded configuration with these
            </Anchor>
          </Text>
        )}
      </Stack>
      {/* Outside the status region, as an alert announces itself. */}
      {clash === undefined ? null : (
        <Alert color="yellow" icon={<TriangleAlert size={18} aria-hidden="true" />} title={`${label(clash.first)} and ${label(clash.second)} clash`}>
          <Text size="sm">
            Because <Phrase parts={clash.why} />.
          </Text>
          <Group gap="xs" mt="xs">
            {clash.droppable.map((path) => (
              <Button key={path} size="compact-xs" variant="default" onClick={() => { onChoose(chosen.filter((each) => each !== path)) }}>
                Drop {label(path)}
              </Button>
            ))}
          </Group>
        </Alert>
      )}
    </Stack>
  )
}
