import type { Job } from "./types";

const USER_AGENT = "resume-ai-builder/1.0";
const TIMEOUT_MS = 25000;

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

export function sanitizeCompanies(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const tokens = input
    .filter((c): c is string => typeof c === "string")
    .map((c) => c.trim().toLowerCase().replace(/[^a-z0-9-_]/g, ""))
    .filter(Boolean);
  return [...new Set(tokens)].slice(0, 10);
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`responded ${res.status}`);
  return (await res.json()) as T;
}

interface GreenhouseJob {
  id?: number;
  title?: string;
  absolute_url?: string;
  updated_at?: string;
  location?: { name?: string };
  offices?: { name?: string; location?: string }[];
  departments?: { name?: string }[];
  content?: string;
}

function decodeGreenhouseContent(content: string | undefined): string {
  if (!content) return "";
  const trimmed = content.trim();
  if (/^[A-Za-z0-9+/=\s]+$/.test(trimmed) && !trimmed.includes("<")) {
    try {
      return Buffer.from(trimmed, "base64").toString("utf8");
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

async function fetchGreenhouse(company: string): Promise<Job[]> {
  const data = await getJson<{ jobs?: GreenhouseJob[] }>(
    `https://boards-api.greenhouse.io/v1/boards/${company}/jobs?content=true`
  );
  return (data.jobs ?? [])
    .filter((j) => j.title && j.absolute_url)
    .map((j) => {
      const description = truncate(
        stripHtml(
          decodeGreenhouseContent(j.content)
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
        )
      );
      return {
        id: `greenhouse-${company}-${j.id ?? j.title}`,
        source: "Greenhouse",
        title: j.title ?? "",
        company,
        location:
          j.offices?.map((o) => o.name ?? o.location ?? "").filter(Boolean).join(", ") ||
          j.location?.name ||
          "",
        url: j.absolute_url ?? "",
        description,
        postedAt: ((j as { first_published?: string }).first_published ?? j.updated_at ?? "").slice(0, 10),
        tags: (j.departments ?? []).map((d) => d.name ?? "").filter(Boolean).slice(0, 8),
      };
    });
}

interface LeverPosting {
  id?: string;
  text?: string;
  hostedUrl?: string;
  createdAt?: number;
  categories?: { commitment?: string; team?: string; location?: string };
  descriptionPlain?: string;
  lists?: { text?: string; content?: string }[];
}

async function fetchLever(company: string): Promise<Job[]> {
  const data = await getJson<LeverPosting[]>(
    `https://api.lever.co/v0/postings/${company}?mode=json`
  );
  return (Array.isArray(data) ? data : [])
    .filter((j) => j.text && j.hostedUrl)
    .map((j) => {
      const listContent = (j.lists ?? [])
        .map((l) => stripHtml(l.content ?? ""))
        .filter(Boolean)
        .join(" ");
      const description = truncate(j.descriptionPlain || listContent);
      return {
        id: `lever-${company}-${j.id ?? j.text}`,
        source: "Lever",
        title: j.text ?? "",
        company,
        location: j.categories?.location || "",
        url: j.hostedUrl ?? "",
        description,
        postedAt: j.createdAt
          ? new Date(j.createdAt).toISOString().slice(0, 10)
          : "",
        tags: [j.categories?.commitment ?? "", j.categories?.team ?? ""]
          .filter(Boolean)
          .slice(0, 8),
      };
    });
}

interface AshbyJob {
  id?: string;
  title?: string;
  location?: string;
  jobUrl?: string;
  publishedAt?: string;
  isRemote?: boolean;
  employmentType?: string;
  department?: string;
  team?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

async function fetchAshby(company: string): Promise<Job[]> {
  const data = await getJson<{ jobs?: AshbyJob[] }>(
    `https://api.ashbyhq.com/posting-api/job-board/${company}`
  );
  return (data.jobs ?? [])
    .filter((j) => j.title && j.jobUrl)
    .map((j) => {
      const description = truncate(
        j.descriptionPlain || stripHtml(j.descriptionHtml ?? "")
      );
      return {
        id: `ashby-${company}-${j.id ?? j.title}`,
        source: "Ashby",
        title: j.title ?? "",
        company,
        location: j.isRemote ? "Remote" : j.location || "",
        url: j.jobUrl ?? "",
        description,
        postedAt: (j.publishedAt ?? "").slice(0, 10),
        tags: [j.department ?? j.team ?? "", j.employmentType ?? ""]
          .filter(Boolean)
          .slice(0, 8),
      };
    });
}

export interface AtsFetchResult {
  jobs: Job[];
  errors: string[];
}

export async function fetchCompanyJobs(companies: string[]): Promise<AtsFetchResult> {
  const tokens = sanitizeCompanies(companies);
  if (tokens.length === 0) return { jobs: [], errors: [] };

  const attempts: [string, () => Promise<Job[]>][] = tokens.flatMap((company) => [
    [`Greenhouse/${company}`, () => fetchGreenhouse(company)],
    [`Lever/${company}`, () => fetchLever(company)],
    [`Ashby/${company}`, () => fetchAshby(company)],
  ]);

  const settled = await Promise.allSettled(attempts.map(([, f]) => f()));

  const jobs: Job[] = [];
  const notFound = new Set<string>(tokens);
  for (let i = 0; i < attempts.length; i++) {
    const result = settled[i];
    if (result.status === "fulfilled" && result.value.length > 0) {
      jobs.push(...result.value);
      notFound.delete(attempts[i][0].split("/")[1]);
    }
  }

  return {
    jobs,
    errors: [...notFound].map((c) => `${c}: not found on Greenhouse, Lever or Ashby`),
  };
}
