import type { Scholarship } from "./types";
import type { UserConnectorKeys } from "./connectors";

interface WorqnowScholarship {
  name?: string;
  type?: string;
  value?: string;
  eligibility?: string;
  notes?: string;
}

interface WorqnowUniversity {
  university_code?: string;
  university_name?: string;
  scholarships?: WorqnowScholarship[];
}

interface WorqnowResponse {
  data?: WorqnowUniversity[];
}

interface WpPost {
  id: number;
  slug: string;
  link: string;
  title: { rendered: string };
  excerpt?: { rendered: string };
  content?: { rendered: string };
  date?: string;
}

const USER_AGENT = "resume-ai-builder/1.0";
const TIMEOUT_MS = 15000;

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text: string, max = 6000): string {
  return text.length > max ? `${text.slice(0, max)}…` : `${text}`;
}

const MONTHS =
  "january|february|march|april|may|june|july|august|september|october|november|december";
const DEADLINE_RE = new RegExp(
  `deadline[^.]{0,60}?((?:${MONTHS})\\s+\\d{1,2},?\\s+\\d{4})`,
  "i"
);
const DEADLINE_RE_2 = new RegExp(
  `((?:${MONTHS})\\s+\\d{1,2},?\\s+\\d{4})\\s*(?:is the deadline|deadline)`,
  "i"
);

function extractDeadline(text: string): string {
  const m = text.match(DEADLINE_RE) ?? text.match(DEADLINE_RE_2);
  return m ? m[1] : "";
}

const FUNDING_RE =
  /(fully funded|partial funding|full scholarship|tuition[\s-]?free|\$[\d,]+|€[\d,]+|£[\d,]+)/i;

function extractFunding(text: string): string {
  const m = text.match(FUNDING_RE);
  return m ? m[0] : "";
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`responded ${res.status}`);
  return (await res.json()) as T;
}

async function fetchWpPosts(
  source: string,
  base: string,
  q: string
): Promise<Scholarship[]> {
  const url = new URL(`${base}/wp-json/wp/v2/posts`);
  url.searchParams.set("per_page", "15");
  if (q) url.searchParams.set("search", q);
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`responded ${res.status}`);
  const posts = (await res.json()) as WpPost[];
  return posts
    .filter((p) => p.title?.rendered && p.link)
    .map((p) => {
      const description = truncate(
        stripHtml(p.content?.rendered ?? p.excerpt?.rendered ?? "")
      );
      return {
        id: `${source.toLowerCase().replace(/\s+/g, "-")}-${p.id}`,
        source,
        title: stripHtml(p.title.rendered),
        provider: "",
        deadline: extractDeadline(description),
        funding: extractFunding(
          `${p.title.rendered} ${description}`.replace(/&#8217;/g, "'")
        ),
        url: p.link,
        description,
        postedAt: (p.date ?? "").slice(0, 10),
      };
    })
    .filter((s) => s.description.length > 150);
}

async function fetchOpportunitiesForAfricans(q: string) {
  return fetchWpPosts("OpportunitiesForAfricans", "https://opportunitiesforafricans.com", q);
}

async function fetchAfterSchoolAfrica(q: string) {
  return fetchWpPosts("AfterSchoolAfrica", "https://www.afterschoolafrica.com", q);
}

async function fetchOpportunitiesCorners(q: string) {
  return fetchWpPosts("OpportunitiesCorners", "https://www.opportunitiescorners.com", q);
}

async function fetchScholarshipsCorner(q: string) {
  return fetchWpPosts("ScholarshipsCorner", "https://scholarshipscorner.website", q);
}

async function fetchWorqnowScholarships(
  q: string,
  keys: UserConnectorKeys
): Promise<Scholarship[]> {
  const country = keys.worqnowCountry || "uk";
  const url = new URL(
    `https://api.worqnow.ai/education/${country}/scholarships`
  );
  const data = await getJson<WorqnowResponse>(url.toString());
  const results: Scholarship[] = [];
  for (const [i, uni] of (data.data ?? []).entries()) {
    for (const [j, s] of (uni.scholarships ?? []).entries()) {
      const title = s.name ?? "";
      if (!title) continue;
      const eligibility = stripHtml(s.eligibility ?? "");
      const notes = stripHtml(s.notes ?? "");
      const description = [eligibility, notes].filter(Boolean).join(". ");
      if (description.length < 20) continue;
      if (
        q &&
        !`${title} ${description}`.toLowerCase().includes(q.toLowerCase())
      )
        continue;
      results.push({
        id: `worqnow-${country}-${i}-${j}`,
        source: `WorqNow · ${country.toUpperCase()}`,
        title,
        provider:
          uni.university_name ??
          (uni.university_code
            ? uni.university_code.replace(/_/g, " ")
            : ""),
        deadline: "",
        funding: [s.value, s.type].filter(Boolean).join(" · "),
        url: "",
        description,
        postedAt: "",
      });
    }
  }
  return results;
}

export interface ScholarshipsFetchResult {
  scholarships: Scholarship[];
  errors: string[];
}

export async function fetchAllScholarships(
  q: string,
  keys: UserConnectorKeys = {}
): Promise<ScholarshipsFetchResult> {
  const fetchers: [string, () => Promise<Scholarship[]>][] = [
    ["OpportunitiesForAfricans", () => fetchOpportunitiesForAfricans(q)],
    ["AfterSchoolAfrica", () => fetchAfterSchoolAfrica(q)],
    ["OpportunitiesCorners", () => fetchOpportunitiesCorners(q)],
    ["ScholarshipsCorner", () => fetchScholarshipsCorner(q)],
    ["WorqNow", () => fetchWorqnowScholarships(q, keys)],
  ];

  const settled = await Promise.allSettled(fetchers.map(([, f]) => f()));

  const errors = settled
    .map((s, i) =>
      s.status === "rejected"
        ? `${fetchers[i][0]}: ${
            s.reason instanceof Error ? s.reason.message : String(s.reason)
          }`
        : null
    )
    .filter((e): e is string => e !== null);

  const seen = new Set<string>();
  const buckets = settled
    .filter(
      (s): s is PromiseFulfilledResult<Scholarship[]> => s.status === "fulfilled"
    )
    .map((s) => s.value);
  const cursors = buckets.map(() => 0);
  const scholarships: Scholarship[] = [];
  while (scholarships.length < 30) {
    let advanced = false;
    for (let b = 0; b < buckets.length && scholarships.length < 30; b++) {
      const bucket = buckets[b];
      while (cursors[b] < bucket.length) {
        const s = bucket[cursors[b]];
        cursors[b] += 1;
        const dedupe = s.title.toLowerCase().slice(0, 80);
        if (seen.has(dedupe)) continue;
        seen.add(dedupe);
        scholarships.push(s);
        advanced = true;
        break;
      }
    }
    if (!advanced) break;
  }

  return { scholarships: scholarships.slice(0, 30), errors };
}
