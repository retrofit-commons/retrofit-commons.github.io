import { hostData, hostsOf } from "../../../src/host-data.ts"
import { site } from "../../../src/site.ts"
import { hostFile } from "../../../src/unit-address.ts"

/* For each host, the part of the model its pages work their tables out from in the browser. */

export const dynamic = "force-static"
export const dynamicParams = false

const files = (): Map<string, string> => new Map(hostsOf(site().model).map((host) => [hostFile(host), host]))

export function generateStaticParams(): { path: string[] }[] {
  return [...files().keys()].map((file) => ({ path: file.split("/").slice(2) }))
}

export async function GET(_request: Request, { params }: Readonly<{ params: Promise<{ path: string[] }> }>): Promise<Response> {
  const file = `/units/${(await params).path.join("/")}`
  const host = files().get(file)
  if (host === undefined) throw new Error(`no host for ${file}`)

  return Response.json(hostData(site().model, host))
}
