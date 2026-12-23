import type { Vacancy } from "./market";

const boards = [
  ["groww", "Groww", "job-boards.eu.greenhouse.io"],
  ["deliveroo", "Deliveroo", "job-boards.greenhouse.io"],
  ["twilio", "Twilio", "job-boards.greenhouse.io"],
  ["stripe", "Stripe", "stripe.com"],
  ["airbnb", "Airbnb", "careers.airbnb.com"],
  ["okta", "Okta", "www.okta.com"],
  ["AccorHotel", "Accor", "jobs.smartrecruiters.com"],
  ["HMGroup", "H&M Group", "jobs.smartrecruiters.com"],
];
type Row = {
  id: number | string;
  name?: string;
  title?: string;
  absolute_url?: string;
  location?: {
    city?: string;
    country?: string;
    name?: string;
    remote?: boolean;
    hybrid?: boolean;
  };
  department?: { label?: string };
  typeOfEmployment?: { label?: string };
  experienceLevel?: { label?: string };
  releasedDate?: string;
  first_published?: string;
  updated_at?: string;
  requisition_id?: string;
};
const indian =
  /(?:^|[\s,(-])(india|bengaluru|bangalore|mumbai|pune|gurugram|gurgaon|delhi|noida|chennai|hyderabad|kolkata|ahmedabad)(?:$|[\s,)-])/i;
export function mapRow(
  row: Row,
  [board, company, host]: string[],
): Vacancy | undefined {
  const smart = host === "jobs.smartrecruiters.com",
    loc = row.location;
  const city = smart ? loc?.city : loc?.name,
    role = smart ? row.name : row.title;
  if (
    !city ||
    !role ||
    !/^\d+$/.test(String(row.id)) ||
    (smart ? loc?.country !== "in" : !indian.test(city))
  )
    return;
  let url;
  try {
    url = new URL(
      smart
        ? "https://jobs.smartrecruiters.com/" + board + "/" + row.id
        : row.absolute_url || "",
    );
  } catch {
    return;
  }
  if (
    url.protocol !== "https:" ||
    url.host !== host ||
    url.username ||
    url.password
  )
    return;
  const remote =
    loc?.remote === true ||
    /\bremote\b|work from home/i.test(city + " " + role);
  const date = row.releasedDate || row.first_published;
  return {
    id: "ext:" + board + ":" + row.id,
    active: true,
    external: {
      source: smart ? "SmartRecruiters" : "Greenhouse",
      url: url.href,
      remote,
      date: date && Number.isFinite(Date.parse(date)) ? date : undefined,
    },
    job: {
      role: role.trim(),
      company,
      city: city.trim(),
      description: [
        remote ? "Remote" : loc?.hybrid ? "Hybrid" : "",
        row.department?.label,
        row.typeOfEmployment?.label,
        row.experienceLevel?.label,
      ]
        .filter(Boolean)
        .join(" · "),
      salary: 0,
      years: -1,
      shift: "",
      hi: false,
      published: true,
    },
  };
}
async function boardFeed(info: string[]) {
  const [board, , host] = info;
  const url =
    host === "jobs.smartrecruiters.com"
      ? "https://api.smartrecruiters.com/v1/companies/" +
        board +
        "/postings?country=in&limit=100"
      : "https://boards-api.greenhouse.io/v1/boards/" + board + "/jobs";
  const res = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    redirect: "error",
    cache: "no-store",
  });
  if (!res.ok) throw Error("Board unavailable");
  const data = await res.json();
  const rows: Row[] = data.content || data.jobs;
  if (!Array.isArray(rows)) throw Error("Missing jobs");
  return rows.map((row) => mapRow(row, info)).filter((j): j is Vacancy => !!j);
}
async function collect() {
  const groups = await Promise.allSettled(boards.map(boardFeed));
  const seen = new Set<string>(),
    jobs: Vacancy[] = [];
  // Interleave employers so one large board doesn't occupy the first page.
  for (let n = 0; n < 100; n++)
    for (const g of groups) {
      if (g.status !== "fulfilled") continue;
      const item = g.value[n];
      if (!item) continue;
      const key = item.job.company + "|" + item.job.city + "|" + item.job.role;
      if (!seen.has(key)) {
        seen.add(key);
        jobs.push(item);
      }
    }
  return {
    jobs,
    checked: Date.now(),
    failed: groups.filter((g) => g.status === "rejected").length,
    total: boards.length,
  };
}
let cached: Awaited<ReturnType<typeof collect>> | undefined;
let inFlight: ReturnType<typeof collect> | undefined;
export async function feeds() {
  if (cached && Date.now() - cached.checked < 600000) return cached;
  inFlight ??= collect()
    .then((data) => {
      if (data.jobs.length) cached = data;
      else if (cached && Date.now() - cached.checked < 3600000)
        return { ...cached, failed: data.failed, stale: true };
      return data;
    })
    .finally(() => {
      inFlight = undefined;
    });
  return inFlight;
}
