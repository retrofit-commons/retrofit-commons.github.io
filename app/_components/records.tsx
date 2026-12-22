import type { ReactNode } from "react"
import type { Page } from "../../src/derive.ts"
import type { Node } from "../../src/model.ts"
import { Address, Checks, Context, Notes, Related, RuledOut, Sources, Statements, Warning } from "./blocks.tsx"

type Props = Readonly<{ page: Page }>

/* One component for each type, holding what that type can carry. */

function ItemRecord({ page }: Props): ReactNode {
  return (
    <>
      <Context page={page} />
      <Notes page={page} />
      <Statements page={page} />
      <RuledOut page={page} />
      <Related page={page} />
      <Sources page={page} />
    </>
  )
}

/** A dimension value of an item, such as one of its bodies. */
function DimensionRecord({ page }: Props): ReactNode {
  return <ItemRecord page={page} />
}

/** One combination an item was made in. */
function ConfigurationRecord({ page }: Props): ReactNode {
  return <ItemRecord page={page} />
}

function ClaimRecord({ page }: Props): ReactNode {
  return (
    <>
      <Context page={page} />
      <Notes page={page} />
      <Related page={page} />
      <Sources page={page} />
    </>
  )
}

function IssueRecord({ page }: Props): ReactNode {
  return (
    <>
      <Context page={page} />
      <Warning page={page} />
      <Notes page={page} />
      <Checks page={page} />
      <Related page={page} />
      <Sources page={page} />
    </>
  )
}

function ResourceRecord({ page }: Props): ReactNode {
  return (
    <>
      <Context page={page} />
      <Notes page={page} />
      <Address page={page} />
      <Related page={page} />
      <Sources page={page} />
    </>
  )
}

function OrganisationRecord({ page }: Props): ReactNode {
  return <ResourceRecord page={page} />
}

/** Something research did not settle. */
function NoteRecord({ page }: Props): ReactNode {
  return <ClaimRecord page={page} />
}

const records: Readonly<Record<Node["type"], (props: Props) => ReactNode>> = {
  item: ItemRecord,
  claim: ClaimRecord,
  issue: IssueRecord,
  resource: ResourceRecord,
  organisation: OrganisationRecord,
  note: NoteRecord,
  dimension: DimensionRecord,
  configuration: ConfigurationRecord,
}

export function RecordBody({ page }: Props): ReactNode {
  const Body = records[page.recordType]

  return <Body page={page} />
}
