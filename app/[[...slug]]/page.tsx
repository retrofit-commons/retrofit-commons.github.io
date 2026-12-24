import type { Metadata } from "next"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { documentTitle } from "../../src/headline.ts"
import { type Route, site } from "../../src/site.ts"
import { cardOwner, siteName, socialMetadata } from "../../src/social.ts"
import { PageContent } from "../_components/content.tsx"
import { Shell } from "../_components/shell.tsx"

type Props = Readonly<{ params: Promise<{ slug?: string[] }> }>

export const dynamicParams = false

export function generateStaticParams(): { slug: string[] }[] {
  return [...site().routes.keys()].map((path) => ({ slug: path.split("/").filter((part) => part !== "") }))
}

async function route({ params }: Props): Promise<Route> {
  const { slug = [] } = await params
  const found = site().routes.get(`/${slug.join("/")}`)
  if (found === undefined) notFound()

  return found
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await route(props)

  const { path, headline, description } = found

  return { title: documentTitle(headline, siteName), description, ...socialMetadata({ path, title: headline, description }, cardOwner(site().routes, found)) }
}

export default async function Page(props: Props): Promise<ReactNode> {
  const { path, content, title } = await route(props)

  return (
    <Shell path={path}>
      <PageContent content={content} path={path} title={title} />
    </Shell>
  )
}
