/** Which recorded car, and which of its bodies, each of the archive's series pages is about. */
export const series: Readonly<Record<string, { host: string, body: string, years: string }>> = {
  453367: { host: "data/items/mercedes-benz/e-class-211.json", body: "saloon", years: "2002-2006" },
  5367: { host: "data/items/mercedes-benz/e-class-211.json", body: "saloon", years: "2006-2009" },
}

/**
 * The chapters whose series have no car recorded by hand, so that each series makes its own: the maker whose folder and name it takes. The key is the chapter page's oid.
 */
export const chapters: Readonly<Record<string, { maker: string, name: string }>> = {
  4327: { maker: "benz", name: "Benz & Cie." },
  5890: { maker: "daimler", name: "Daimler-Motoren-Gesellschaft" },
  4147: { maker: "mercedes-benz", name: "Mercedes-Benz" },
}
