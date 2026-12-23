/** Which recorded car, and which of its bodies, each of the archive's series pages is about. */
export const series: Readonly<Record<string, { host: string, body: string, years: string }>> = {
  453367: { host: "data/items/mercedes-benz/e-class-211.json", body: "saloon", years: "2002-2006" },
  5367: { host: "data/items/mercedes-benz/e-class-211.json", body: "saloon", years: "2006-2009" },
  406083: { host: "data/items/mercedes-benz/e-class-212.json", body: "saloon", years: "2009-2013" },
  6009697: { host: "data/items/mercedes-benz/e-class-212.json", body: "saloon", years: "2013-2016" },
  6010878: { host: "data/items/mercedes-benz/e-class-212.json", body: "estate", years: "2009-2013" },
  6012091: { host: "data/items/mercedes-benz/e-class-212.json", body: "estate", years: "2013-2016" },
  6009652: { host: "data/items/mercedes-benz/e-class-212.json", body: "coupe", years: "2009-2013" },
  6009661: { host: "data/items/mercedes-benz/e-class-212.json", body: "coupe", years: "2013-2016" },
  6009645: { host: "data/items/mercedes-benz/e-class-212.json", body: "cabriolet", years: "2010-2013" },
  6009649: { host: "data/items/mercedes-benz/e-class-212.json", body: "cabriolet", years: "2013-2016" },
  6016936: { host: "data/items/mercedes-benz/sl-r231.json", body: "roadster", years: "2012-2016" },
}

/**
 * The chapters whose series have no car recorded by hand, so that each series makes its own: the maker whose folder and name it takes. The key is the chapter page's oid.
 */
export const chapters: Readonly<Record<string, { maker: string, name: string }>> = {
  4327: { maker: "benz", name: "Benz & Cie." },
  5890: { maker: "daimler", name: "Daimler-Motoren-Gesellschaft" },
  4147: { maker: "mercedes-benz", name: "Mercedes-Benz" },
}
