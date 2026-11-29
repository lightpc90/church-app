// Reading an uploaded house fellowship list (CSV or Excel, already turned into rows of cells).
// Pure module: used in the browser to preview the upload before it's sent.

export type FellowshipRow = {
  center: string;
  address: string;
  zone: string;
  teacher: string;
  teacher_phone: string;
  host: string;
  host_phone: string;
  lat: number | null;
  lng: number | null;
};
type Field = keyof FellowshipRow;

/** Accepted column headings (compared without case, spaces or punctuation). */
const HEADINGS: Record<Field, string[]> = {
  center: ["fellowship", "fellowshipname", "housefellowship", "center", "centre", "centername", "centrename", "name"],
  address: ["address", "fulladdress", "streetaddress"],
  zone: ["community", "zone", "area", "neighbourhood", "neighborhood"],
  teacher: ["teacher", "teachername", "leader", "leadername"],
  teacher_phone: ["teacherphone", "teachersphone", "teachernumber", "teacherphonenumber", "leaderphone"],
  host: ["host", "hostname"],
  host_phone: ["hostphone", "hostsphone", "hostnumber", "hostphonenumber"],
  lat: ["latitude", "lat"],
  lng: ["longitude", "lng", "long", "lon"],
};
const REQUIRED: Field[] = ["center", "address"];
export const TEMPLATE_HEADINGS = ["Fellowship name", "Community", "Address", "Teacher", "Teacher phone", "Host", "Host phone", "Latitude", "Longitude"];

const squash = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Excel turns 08031234567 into the number 8031234567: put the 0 back. */
function phoneText(v: unknown) {
  const s = String(v ?? "").trim();
  return /^[789]\d{9}$/.test(s) ? `0${s}` : s;
}
function coord(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(String(v).trim());
  return Number.isFinite(n) ? n : NaN;
}

export type ParsedSheet = { rows: FellowshipRow[]; errors: string[]; missingColumns: string[] };

export function parseFellowshipSheet(cells: unknown[][]): ParsedSheet {
  const headerIndex = cells.findIndex((r) => r.some((c) => String(c ?? "").trim() !== ""));
  if (headerIndex < 0) return { rows: [], errors: ["The file is empty."], missingColumns: [] };
  const header = cells[headerIndex].map(squash);
  const col = Object.fromEntries(
    (Object.keys(HEADINGS) as Field[]).map((f) => [f, header.findIndex((h) => HEADINGS[f].includes(h))])
  ) as Record<Field, number>;
  const missingColumns = REQUIRED.filter((f) => col[f] < 0).map((f) => (f === "center" ? "Fellowship name" : "Address"));
  if (missingColumns.length) return { rows: [], errors: [], missingColumns };

  const rows: FellowshipRow[] = [];
  const errors: string[] = [];
  const get = (r: unknown[], f: Field) => (col[f] >= 0 ? r[col[f]] : "");
  cells.slice(headerIndex + 1).forEach((r, i) => {
    const line = headerIndex + i + 2; // as the spreadsheet numbers it
    if (!r.some((c) => String(c ?? "").trim() !== "")) return;
    const row: FellowshipRow = {
      center: String(get(r, "center") ?? "").trim(),
      address: String(get(r, "address") ?? "").trim(),
      zone: String(get(r, "zone") ?? "").trim(),
      teacher: String(get(r, "teacher") ?? "").trim(),
      teacher_phone: phoneText(get(r, "teacher_phone")),
      host: String(get(r, "host") ?? "").trim(),
      host_phone: phoneText(get(r, "host_phone")),
      lat: coord(get(r, "lat")),
      lng: coord(get(r, "lng")),
    };
    const problems: string[] = [];
    if (!row.center) problems.push("no fellowship name");
    if (!row.address) problems.push("no address");
    for (const [k, label] of [["teacher_phone", "teacher phone"], ["host_phone", "host phone"]] as const) {
      if (row[k] && !/^\+?[0-9\s-]{7,20}$/.test(row[k])) problems.push(`${label} “${row[k]}” isn't a phone number`);
    }
    if (Number.isNaN(row.lat) || Number.isNaN(row.lng) || (row.lat === null) !== (row.lng === null)) problems.push("latitude/longitude need both numbers, or leave both empty");
    if (problems.length) errors.push(`Row ${line}: ${problems.join(", ")}`);
    rows.push(row);
  });
  const seen = new Map<string, number>();
  rows.forEach((r, i) => {
    const k = r.center.toLowerCase();
    if (k && seen.has(k)) errors.push(`“${r.center}” is listed more than once`);
    seen.set(k, i);
  });
  return { rows, errors, missingColumns };
}

export function templateCsv() {
  const example = ["Abijo GRA Centre", "Abijo GRA", "12 Example Close, Abijo GRA, Lekki", "Bro. Example", "08030000000", "Sis. Example", "08030000001", "", ""];
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return [TEMPLATE_HEADINGS, example].map((r) => r.map(esc).join(",")).join("\n");
}

/** Whether a fellowship can be found by the public "near me" search (see the locate API). */
export const mapState = (f: { address: string; locatedFor: string | null; lat: number | null }) =>
  f.locatedFor === f.address && f.lat !== null ? "Found" : f.locatedFor === `not-found:${f.address}` ? "Not found" : "Not yet";
