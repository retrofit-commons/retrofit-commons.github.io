/** Which recorded car, and which of its bodies, each of the archive's series pages is about. */
export const series: Readonly<Record<string, { host: string, body: string, years: string }>> = {
  453367: { host: "data/items/mercedes-benz/e-class-211.json", body: "saloon", years: "2002-2006" },
  4262: { host: "data/items/mercedes-benz/a-class-w176.json", body: "hatchback", years: "2012-2015" },
  6002772: { host: "data/items/mercedes-benz/cls-c218.json", body: "coupe", years: "2010-2014" },
  6016889: { host: "data/items/mercedes-benz/s-class-221.json", body: "saloon", years: "2009-2013" },
  6016942: { host: "data/items/mercedes-benz/slk-r172.json", body: "roadster", years: "2011-2015" },
  6001244: { host: "data/items/mercedes-benz/cla-c117.json", body: "coupe", years: "2013-2016" },
  190342636: { host: "data/items/mercedes-benz/cla-c117.json", body: "shooting-brake", years: "2015-2016" },
  6012166: { host: "data/items/mercedes-benz/gl-class-x166.json", body: "suv", years: "2012-2015" },
  6001018: { host: "data/items/mercedes-benz/c-class-204.json", body: "coupe", years: "2011-2015" },
  6013001: { host: "data/items/mercedes-benz/glk-x204.json", body: "suv", years: "2012-2015" },
  5992351: { host: "data/items/mercedes-benz/c-class-204.json", body: "saloon", years: "2011-2014" },
  6001065: { host: "data/items/mercedes-benz/c-class-204.json", body: "estate", years: "2011-2014" },
  191239114: { host: "data/items/mercedes-benz/cl-class-c216.json", body: "coupe", years: "2010-2014" },
  6013084: { host: "data/items/mercedes-benz/m-class-166.json", body: "suv", years: "2011-2015" },
  4756: { host: "data/items/mercedes-benz/g-class-461.json", body: "cross-country", years: "1992-2021" },
  6017058: { host: "data/items/mercedes-benz/vito-639.json", body: "van", years: "2010-2014" },
  6003704: { host: "data/items/mercedes-benz/cls-c218.json", body: "shooting-brake", years: "2012-2014" },
  6012132: { host: "data/items/mercedes-benz/g-class-463-1990.json", body: "suv", years: "2008-2012" },
  5991959: { host: "data/items/mercedes-benz/b-class-w246.json", body: "mpv", years: "2011-2014" },
  6016956: { host: "data/items/mercedes-benz/sls-c197.json", body: "coupe", years: "2010-2014" },
  6016958: { host: "data/items/mercedes-benz/sls-c197.json", body: "roadster", years: "2011-2014" },
  6013088: { host: "data/items/mercedes-benz/r-class-251.json", body: "mpv", years: "2010-2013" },
  5990972: { host: "data/items/mercedes-benz/a-class-w169.json", body: "hatchback", years: "2008-2012" },
  6012159: { host: "data/items/mercedes-benz/gl-class-x164.json", body: "suv", years: "2009-2012" },
  6012870: { host: "data/items/mercedes-benz/glk-x204.json", body: "suv", years: "2008-2012" },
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
  6178: { maker: "maybach", name: "Maybach" },
}
