import { schemas } from "../../../src/site.ts"

/* Publishes the schemas that record files name in "$schema", each at the address its "$id" and every "$ref" to it give. */

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams(): { path: string[] }[] {
  return [...schemas().keys()].map((file) => ({ path: file.split("/") }))
}

export async function GET(_request: Request, { params }: Readonly<{ params: Promise<{ path: string[] }> }>): Promise<Response> {
  const file = (await params).path.join("/")
  const schema = schemas().get(file)
  if (schema === undefined) throw new Error(`no schema ${file}`)

  return new Response(JSON.stringify(schema, null, 2), { headers: { "Content-Type": "application/schema+json" } })
}
