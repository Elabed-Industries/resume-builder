import type { Job } from "./types";
import { listPostings } from "./store";
import {
  hasAdzuna,
  type UserConnectorKeys,
} from "./connectors";
import { fetchCompanyJobs, sanitizeCompanies } from "./ats";

interface AdzunaResult {
  id?: string;
  title?: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
  description?: string;
  redirect_url?: string;
  created?: string;
  salary_min?: number;
  salary_max?: number;
  category?: { label?: string };
}

interface AdzunaResponse {
  results?: AdzunaResult[];
}

function salaryTag(min?: number, max?: number): string | null {
  if (!min && !max) return null;
  const lo = Math.round(min ?? max ?? 0);
  const hi = Math.round(max ?? min ?? 0);
  return lo === hi ? `~${lo.toLocaleString()}` : `${lo.toLocaleString()}–${hi.toLocaleString()}`;
}

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category: string;
  publication_date: string;
  candidate_required_location: string;
  description: string;
  tags: string[];
}

interface RemotiveResponse {
  jobs?: RemotiveJob[];
}

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags: string[];
  job_types: string[];
  location: string;
  created_at: number;
}

interface ArbeitnowResponse {
  data?: ArbeitnowJob[];
}

interface RemoteOkJob {
  id?: number;
  slug?: string;
  url?: string;
  position?: string;
  company?: string;
  location?: string;
  tags?: string[];
  description?: string;
  date?: string;
}

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo?: string;
  jobDescription?: string;
  jobExcerpt?: string;
  pubDate?: string;
  jobType?: string[];
  jobLevel?: string;
}

interface JobicyResponse {
  jobs?: JobicyJob[];
}

interface HimalayasJob {
  guid?: string;
  title?: string;
  companyName?: string;
  description?: string;
  excerpt?: string;
  pubDate?: string | number;
  applicationLink?: string;
  locationRestrictions?: string[];
  categories?: string[];
}

interface HimalayasResponse {
  jobs?: HimalayasJob[];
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
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function matchesQuery(job: Job, q: string): boolean {
  if (!q) return true;
  const haystack = [job.title, job.company, job.location, job.tags.join(" ")]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((term) => haystack.includes(term));
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`responded ${res.status}`);
  return (await res.json()) as T;
}

async function fetchRemotive(q: string): Promise<Job[]> {
  const url = new URL("https://remotive.com/api/remote-jobs");
  if (q) url.searchParams.set("search", q);
  url.searchParams.set("limit", "20");
  const data = await getJson<RemotiveResponse>(url.toString());
  return (data.jobs ?? []).map((j) => ({
    id: `remotive-${j.id}`,
    source: "Remotive",
    title: j.title ?? "",
    company: j.company_name ?? "",
    location: j.candidate_required_location || "Remote",
    url: j.url ?? "",
    description: truncate(stripHtml(j.description ?? "")),
    postedAt: (j.publication_date ?? "").slice(0, 10),
    tags: (j.tags ?? []).slice(0, 8),
  }));
}

async function fetchArbeitnow(q: string): Promise<Job[]> {
  const data = await getJson<ArbeitnowResponse>(
    "https://www.arbeitnow.com/api/job-board-api"
  );
  const jobs: Job[] = (data.data ?? []).map((j) => ({
    id: `arbeitnow-${j.slug}`,
    source: "Arbeitnow",
    title: j.title ?? "",
    company: j.company_name ?? "",
    location: j.remote ? "Remote" : j.location || "",
    url: j.url ?? "",
    description: truncate(stripHtml(j.description ?? "")),
    postedAt: j.created_at
      ? new Date(j.created_at * 1000).toISOString().slice(0, 10)
      : "",
    tags: [...(j.tags ?? []), ...(j.job_types ?? [])].slice(0, 8),
  }));
  return jobs.filter((job) => matchesQuery(job, q));
}

async function fetchRemoteOk(q: string): Promise<Job[]> {
  const data = await getJson<RemoteOkJob[]>("https://remoteok.com/api");
  const jobs: Job[] = data
    .filter((j) => (j.id ?? j.slug) != null && j.position)
    .map((j) => ({
      id: `remoteok-${j.slug ?? j.id}`,
      source: "RemoteOK",
      title: j.position ?? "",
      company: j.company ?? "",
      location: j.location || "Remote",
      url: j.url ?? "",
      description: truncate(stripHtml(j.description ?? "")),
      postedAt: (j.date ?? "").slice(0, 10),
      tags: (j.tags ?? []).slice(0, 8),
    }));
  return jobs.filter((job) => matchesQuery(job, q));
}

async function fetchJobicy(q: string): Promise<Job[]> {
  const url = new URL("https://jobicy.com/api/v2/remote-jobs");
  url.searchParams.set("count", "50");
  if (q) url.searchParams.set("tag", q);
  const data = await getJson<JobicyResponse>(url.toString());
  const jobs: Job[] = (data.jobs ?? []).map((j) => ({
    id: `jobicy-${j.id}`,
    source: "Jobicy",
    title: j.jobTitle ?? "",
    company: j.companyName ?? "",
    location: j.jobGeo || "Remote",
    url: j.url ?? "",
    description: truncate(stripHtml(j.jobDescription ?? j.jobExcerpt ?? "")),
    postedAt: (j.pubDate ?? "").slice(0, 10),
    tags: [...(j.jobType ?? []), j.jobLevel ?? ""].filter(Boolean).slice(0, 8),
  }));
  return jobs.filter((job) => matchesQuery(job, q));
}

function toDate(value: string | number | undefined): string {
  if (value == null || value === "") return "";
  if (typeof value === "number") {
    const ms = value > 1e12 ? value : value * 1000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? ""
    : parsed.toISOString().slice(0, 10);
}

async function fetchHimalayas(q: string): Promise<Job[]> {
  const url = new URL("https://himalayas.app/jobs/api");
  url.searchParams.set("limit", "50");
  const data = await getJson<HimalayasResponse>(url.toString());
  const jobs: Job[] = (data.jobs ?? []).map((j) => ({
    id: `himalayas-${j.guid ?? j.title ?? ""}`,
    source: "Himalayas",
    title: j.title ?? "",
    company: j.companyName ?? "",
    location: (j.locationRestrictions ?? []).join(", ") || "Remote",
    url: j.applicationLink ?? "",
    description: truncate(stripHtml(j.description ?? j.excerpt ?? "")),
    postedAt: toDate(j.pubDate),
    tags: (j.categories ?? []).slice(0, 8),
  }));
  return jobs.filter((job) => matchesQuery(job, q));
}

async function fetchAdzuna(
  q: string,
  keys: UserConnectorKeys
): Promise<Job[]> {
  const appId = keys.adzunaAppId || process.env.ADZUNA_APP_ID || "";
  const appKey = keys.adzunaAppKey || process.env.ADZUNA_APP_KEY || "";
  if (!appId || !appKey) throw new Error("no credentials");
  const country = keys.adzunaCountry || "us";
  const url = new URL(
    `https://api.adzuna.com/v1/api/jobs/${country}/search/1`
  );
  url.searchParams.set("app_id", appId);
  url.searchParams.set("app_key", appKey);
  if (q) url.searchParams.set("what", q);
  url.searchParams.set("results_per_page", "25");
  url.searchParams.set("content-type", "application/json");
  const data = await getJson<AdzunaResponse>(url.toString());
  return (data.results ?? [])
    .filter((r) => r.title && r.redirect_url)
    .map((r) => ({
      id: `adzuna-${r.id ?? r.redirect_url}`,
      source: "Adzuna",
      title: r.title ?? "",
      company: r.company?.display_name ?? "",
      location: r.location?.display_name || country.toUpperCase(),
      url: r.redirect_url ?? "",
      description: truncate(stripHtml(r.description ?? "")),
      postedAt: (r.created ?? "").slice(0, 10),
      tags: [r.category?.label ?? "", salaryTag(r.salary_min, r.salary_max) ?? ""]
        .filter(Boolean)
        .slice(0, 8),
    }));
}

export interface JobsFetchResult {
  jobs: Job[];
  errors: string[];
}

async function fetchEmployerPostings(q: string): Promise<Job[]> {
  const postings = await listPostings();
  const jobs: Job[] = postings.map((p) => ({
    id: `employer-${p.id}`,
    source: p.kind === "internship" ? "Employer · Internship" : "Employer",
    title: p.title,
    company: p.company,
    location: p.location || "",
    url: "",
    description: p.description,
    postedAt: p.createdAt.slice(0, 10),
    tags: [p.kind, p.location || ""].filter(Boolean).slice(0, 8),
    postingId: p.id,
    contactEmail: p.employerEmail,
  }));
  return jobs.filter((job) => matchesQuery(job, q));
}

export async function fetchAllJobs(
  q: string,
  keys: UserConnectorKeys = {},
  companies: unknown = []
): Promise<JobsFetchResult> {
  const companyTokens = sanitizeCompanies(companies);
  let errorsFromAts: string[] = [];
  const fetchers: [string, () => Promise<Job[]>][] = [
    ["Remotive", () => fetchRemotive(q)],
    ["Arbeitnow", () => fetchArbeitnow(q)],
    ["RemoteOK", () => fetchRemoteOk(q)],
    ["Jobicy", () => fetchJobicy(q)],
    ["Himalayas", () => fetchHimalayas(q)],
    ["Employer postings", () => fetchEmployerPostings(q)],
  ];
  if (hasAdzuna(keys)) {
    fetchers.push(["Adzuna", () => fetchAdzuna(q, keys)]);
  }
  if (companyTokens.length > 0) {
    fetchers.push(["Company ATS", () => fetchCompanyJobs(companyTokens).then((r) => {
      errorsFromAts = r.errors;
      return r.jobs;
    })]);
  }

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
      (s): s is PromiseFulfilledResult<Job[]> => s.status === "fulfilled"
    )
    .map((s) => s.value);
  const cursors = buckets.map(() => 0);
  const jobs: Job[] = [];
  while (jobs.length < 60) {
    let advanced = false;
    for (let b = 0; b < buckets.length && jobs.length < 60; b++) {
      const bucket = buckets[b];
      while (cursors[b] < bucket.length) {
        const job = bucket[cursors[b]];
        cursors[b] += 1;
        if (!job.title) continue;
        const dedupe = `${job.title}|${job.company}`.toLowerCase();
        if (seen.has(dedupe)) continue;
        seen.add(dedupe);
        jobs.push(job);
        advanced = true;
        break;
      }
    }
    if (!advanced) break;
  }

  return { jobs: jobs.slice(0, 60), errors: [...errors, ...errorsFromAts] };
}
