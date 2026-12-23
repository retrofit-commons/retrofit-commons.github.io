"use client"

import { Anchor, Button, Group, Select, Stack, Text } from "@mantine/core"
import { type ReactNode, useMemo } from "react"
import type { Model } from "../../src/model.ts"
import { changes, type Option, type Row, switcher } from "../../src/siblings.ts"
import { Phrase } from "./phrase.tsx"

/** As many choices as read at a glance side by side; more are searched in a list. */
const mostButtons = 8

const words = (option: Option): string => (option.why ?? []).map((part) => (typeof part === "string" ? part : part.text)).join("")

/** Goes to another configuration, keeping the chosen options. */
function go(link: string): void {
  window.location.assign(`/${link}${window.location.search}`)
}

function Buttons({ row }: Readonly<{ row: Row }>): ReactNode {
  return (
    <Group gap={4}>
      {row.options.map((option) =>
        option.to === undefined ? (
          <Button key={option.label} size="compact-xs" variant="default" disabled title={words(option)}>
            {option.label}
          </Button>
        ) : (
          <Button key={option.label} component="a" href={`/${option.to}`} size="compact-xs" variant={option.current ? "filled" : "default"} aria-current={option.current ? "page" : undefined}>
            {option.label}
          </Button>
        ),
      )}
    </Group>
  )
}

function List({ row }: Readonly<{ row: Row }>): ReactNode {
  return (
    <Select
      size="xs"
      maw="24rem"
      aria-label={row.name}
      searchable
      allowDeselect={false}
      value={row.options.find(({ current }) => current)?.label ?? null}
      data={row.options.map((option) => ({ value: option.label, label: option.to === undefined ? `${option.label} (${words(option)})` : option.label, disabled: option.to === undefined }))}
      onChange={(label) => {
        const to = row.options.find((option) => option.label === label)?.to
        if (to !== undefined) go(to)
      }}
    />
  )
}

/** The reasons beside each greyed choice, and what else a choice changes, written out for a screen with no pointer to hover. */
function Notes({ row }: Readonly<{ row: Row }>): ReactNode {
  if (row.options.length > mostButtons) return null
  const greyed = row.options.filter((option) => option.to === undefined)
  const changing = row.options.filter((option) => option.also.length > 0)

  return (
    <>
      {greyed.map((option) => (
        <Text key={option.label} size="xs" c="dimmed">
          {option.label}: <Phrase parts={option.why ?? []} />
        </Text>
      ))}
      {changing.map((option) => (
        <Text key={option.label} size="xs" c="dimmed">
          {option.label} also changes {option.also.join(", ")}
        </Text>
      ))}
    </>
  )
}

/** What applies to one of the configurations a single choice away and not to this one. */
function Differences({ model, id, rows }: Readonly<{ model: Model; id: string; rows: readonly Row[] }>): ReactNode {
  const neighbours = rows.filter((row) => row.options.length <= mostButtons).flatMap((row) => row.options.flatMap((option) => (option.to === undefined || option.current || option.also.length > 0 ? [] : [{ name: row.name, label: option.label, to: option.to }])))
  if (neighbours.length === 0) return null
  const listed = (heading: string, records: ReturnType<typeof changes>["gained"]): ReactNode =>
    records.length === 0 ? null : (
      <Text size="sm">
        {heading}:{" "}
        {records.map(({ text, link }, index) => (
          <span key={link}>
            {index === 0 ? "" : ", "}
            <Anchor href={link} inherit>
              {text}
            </Anchor>
          </span>
        ))}
      </Text>
    )

  return (
    <Stack gap={4}>
      <Text size="sm" fw={700}>
        What changes
      </Text>
      {neighbours.map(({ name, label, to }) => {
        const { gained, lost, reworded, newlyPossible, newlyRuledOut } = changes(model, id, to)

        return (
          <div key={`${name} ${label}`}>
            <Text size="sm" fw={500}>
              {name} {label} instead
            </Text>
            {[gained, lost, reworded, newlyPossible, newlyRuledOut].every((each) => each.length === 0) ? <Text size="sm">Nothing recorded differs.</Text> : null}
            {listed("Only there", gained)}
            {listed("Only here", lost)}
            {listed("Possible there and not here", newlyPossible)}
            {listed("Ruled out there", newlyRuledOut)}
            {reworded.map(({ record, here, there }) => (
              <Text key={record.link} size="sm">
                <Anchor href={record.link} inherit>
                  {record.text}
                </Anchor>
                : {there} there, {here} here
              </Text>
            ))}
          </div>
        )
      })}
    </Stack>
  )
}

/** One row for each thing that varies between the host's configurations. */
export function Switcher({ model, id }: Readonly<{ model: Model; id: string }>): ReactNode {
  const rows = useMemo(() => switcher(model, id), [model, id])
  if (rows.length === 0) return null

  return (
    <Stack gap="xs" my="md" data-pagefind-ignore>
      {rows.map((row) => (
        <div key={row.name}>
          <Text size="xs" fw={500} mb={2}>
            {row.name}
          </Text>
          {row.options.length > mostButtons ? <List row={row} /> : <Buttons row={row} />}
          <Notes row={row} />
        </div>
      ))}
      <Differences model={model} id={id} rows={rows} />
    </Stack>
  )
}
