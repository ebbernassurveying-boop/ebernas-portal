/** @jest-environment jsdom */
import { parseKml, prepareLots, findOverlaps, matchInfo, searchLots, casesForLot, toKml, ringArea, metersPerDegree, lotNumbers } from "./lotGeo";

const clip = (() => { try { return require("polygon-clipping"); } catch { return null; } })();
const LAT = 16.18, LNG = 119.86, m = metersPerDegree(LAT);
const pt = (x, y) => `${LNG + x / m.x},${LAT + y / m.y},0`;
const rect = (x, y, w, h) => [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h), pt(x, y)].join(" ");
const poly = (name, c, extra = "") => `<Placemark><name>${name}</name>${extra}<Polygon><outerBoundaryIs><LinearRing><coordinates>${c}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
const kml = (b) => `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Folder><name>Garrita</name>${b}</Folder></Document></kml>`;

test("lot no. sa pangalan ng polygon, at sukat", () => {
  const r = parseKml([kml(poly("Lot 4410-B", rect(0, 0, 20, 30)))]);
  expect(r.lots[0]).toMatchObject({ n: "4410-B", s: "Garrita" });
  expect(ringArea(r.lots[0].r)).toBeCloseTo(600, 0);
});

test("CAD na KMZ: saradong linya + hiwalay na text ng lot no.; hindi isinasama ang bukas na linya", () => {
  const line = (c) => `<Placemark><name>LWPOLYLINE</name><LineString><coordinates>${c}</coordinates></LineString></Placemark>`;
  const text = (n, x, y) => `<Placemark><name>${n}</name><Point><coordinates>${pt(x, y)}</coordinates></Point></Placemark>`;
  const r = parseKml([kml(line(rect(0, 0, 20, 20)) + line(rect(20, 0, 20, 20)) + line(`${pt(0, 50)} ${pt(90, 50)}`) + text("77", 10, 10) + text("JUAN CRUZ", 9, 5) + text("78", 30, 10))]);
  expect(r.lots.map((l) => l.n)).toEqual(["77", "78"]);
  expect(r.lots[0].t).toBe("JUAN CRUZ");
  expect(r.openLines).toBe(1);
});

test("datos sa ExtendedData at description", () => {
  const ext = `<ExtendedData><SchemaData><SimpleData name="CLAIMANT">Rosa &amp; Ben</SimpleData></SchemaData></ExtendedData><description><![CDATA[<table><tr><td>Tax Dec No</td><td>12-0034</td></tr></table>]]></description>`;
  expect(parseKml([kml(poly("5", rect(0, 0, 9, 9), ext))]).lots[0].a).toEqual({ owner: "Rosa & Ben", taxDecNo: "12-0034" });
});

test("hindi pa-save ng larawan bilang lote", () => {
  expect(parseKml([kml("<GroundOverlay><name>x</name></GroundOverlay>")])).toMatchObject({ lots: [], images: 1 });
});

(clip ? test : test.skip)("overlap: totoong patong, dikit lang, at dobleng lote", async () => {
  const lots = prepareLots(parseKml([kml(
    poly("1", rect(0, 0, 20, 20)) + poly("2", rect(20, 0, 20, 20)) + poly("3", rect(35, 0, 20, 20)) + poly("1", rect(0, 0, 20, 20))
  )]).lots);
  const r = await findOverlaps(lots, clip.default || clip, { minSqm: 10 });
  expect(r.pairs.map((p) => [p.a.n, p.b.n])).toEqual([["2", "3"]]);
  expect(r.pairs[0].area).toBeCloseTo(100, 0);
  expect([...r.duplicates]).toEqual([3]);
});

test("bagong KMZ: nananatili ang may-ari kahit umusog nang kaunti ang lote", () => {
  const lots = prepareLots(parseKml([kml(poly("7", rect(5, 5, 20, 20)) + poly("7", rect(900, 0, 20, 20)))]).lots);
  const { byLot, lost } = matchInfo(lots, [{ id: "a", lotNo: "Lot 7", at: [LNG, LAT], owner: "Ana" }, { id: "b", lotNo: "99", at: [LNG, LAT], owner: "Wala" }]);
  expect(byLot.get(0).owner).toBe("Ana"); expect(byLot.has(1)).toBe(false); expect(lost).toHaveLength(1);
  expect(searchLots(lots, byLot, "ana")[0].i).toBe(0);
  expect(searchLots(lots, byLot, "7")).toHaveLength(2);
});

test("case: kailangang tugma ang lot no. AT munisipyo", () => {
  const cs = { "Ana — Lot 7": { lotNo: "7", propertyLocation: "Garrita, Bani, Pangasinan" }, "Ben — Lot 7": { lotNo: "7", propertyLocation: "Agno, Pangasinan" } };
  expect(casesForLot(cs, "7", "Bani").map((c) => c.key)).toEqual(["Ana — Lot 7"]);
});

test("export: nababasa ulit, kasama ang may-ari", () => {
  const lots = prepareLots(parseKml([kml(poly("8", rect(0, 0, 9, 9)))]).lots);
  const back = parseKml([toKml("Bani", lots, new Map([[0, { owner: "A < B", titleNo: "T-1" }]]))]);
  expect(back.lots[0]).toMatchObject({ n: "8", a: { owner: "A < B", titleNo: "T-1" } });
});

test("lot no. ng case na may kasamang plano, block, o maraming lote", () => {
  expect(lotNumbers("1-E, CSD-0033063 (OLT)")).toEqual(["1-E"]);
  expect(lotNumbers("1222 , 1248 & 1249")).toEqual(["1222", "1248", "1249"]);
  expect(lotNumbers("4472, CAD. 384-D")).toEqual(["4472"]);
  expect(lotNumbers("9, BLK 2, CSD-01-037253-D")).toEqual(["9"]);
  expect(lotNumbers("1-A, PSD-152243 (LRC)")).toEqual(["1-A"]);
  expect(lotNumbers("Lot 4410-B")).toEqual(["4410-B"]);
});

test("KMZ galing ArcGIS: LotNumber, SurveyPlan, barangay at area sa HTML table", () => {
  const d = `<description><![CDATA[<table><tr><td>77</td></tr><tr><td><table><tr>\n<td>LotNumber</td>\n<td>77</td>\n</tr>\n<tr bgcolor="#D4E4F3">\n<td>SurveyPlan</td>\n<td>PLS 1118</td>\n</tr><tr>\n<td>BarangayNa</td>\n<td>ARWAS</td>\n</tr><tr><td>Area</td><td>18846</td></tr><tr><td>Remarks</td><td></td></tr></table></td></tr></table>]]></description>`;
  expect(parseKml([kml(poly("77", rect(0, 0, 9, 9), d))]).lots[0]).toMatchObject({ n: "77", a: { plan: "PLS 1118", location: "ARWAS", areaRec: "18846" } });
});
