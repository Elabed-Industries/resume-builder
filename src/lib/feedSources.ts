import {
  canonicalUrl,
  type FeedItem,
  type FeedSourceConfig,
} from "./feed";
import {
  listFeedItems,
  loadSourceConfig,
  recordDeadlineChanges,
  snapshotFailed,
  snapshotSource,
} from "./feedStore";

const USER_AGENT = "resume-ai-builder/1.0";
const TIMEOUT_MS = 25000;

const DEMO_ITEMS: FeedItem[] = [
  {
    id: "demo-1",
    kind: "scholarship",
    title: "Example funded biophysics PhD",
    organization: "Example University",
    url: "https://example.org/awards/biophysics",
    nationalities: ["EG", "JO"],
    skills: ["Python", "biophysics"],
  },
  {
    id: "demo-2",
    kind: "job",
    title: "Example Python data analyst",
    organization: "Example Lab",
    url: "https://example.org/jobs/42",
    location: "Cairo",
    min_years: 2,
    skills: ["Python", "SQL"],
  },
  {
    id: "demo-3",
    kind: "scholarship",
    title: "Example arts fellowship",
    organization: "Example Arts School",
    url: "https://example.org/awards/arts",
    nationalities: ["CA"],
  },
];

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "User-Agent": USER_AGENT, ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`responded ${res.status}`);
  return (await res.json()) as T;
}

interface GrantsHit {
  id?: string | number;
  title?: string;
  agencyName?: string;
  agencyCode?: string;
  closeDate?: string;
}

async function fetchGrants(keyword: string): Promise<FeedItem[]> {
  const rows: FeedItem[] = [];
  let start = 0;
  for (;;) {
    const data = await getJson<{
      errorcode?: string | number;
      data?: { oppHits?: GrantsHit[]; hitCount?: number };
    }>("https://api.grants.gov/v1/api/search2", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        keyword,
        oppStatuses: "posted",
        rows: 100,
        startRecordNum: start,
        eligibilities: "25",
      }),
    });
    if (String(data.errorcode) !== "0") {
      throw new Error("Grants.gov search failed");
    }
    const page = data.data?.oppHits ?? [];
    for (const item of page) {
      const id = String(item.id ?? "");
      if (!id) continue;
      rows.push({
        id,
        kind: "grant",
        title: item.title ?? "",
        organization:
          item.agencyName || item.agencyCode || "Grants.gov",
        url: `https://www.grants.gov/search-results-detail/${encodeURIComponent(id)}`,
        deadline: item.closeDate ?? "",
      });
    }
    const total = Number(data.data?.hitCount ?? 0);
    if (rows.length >= total || page.length === 0) return rows;
    start += 100;
  }
}

interface UsajobsMatch {
  MatchedObjectId?: string;
  MatchedObjectDescriptor?: {
    PositionTitle?: string;
    OrganizationName?: string;
    PositionURI?: string;
    PositionLocationDisplay?: string;
    ApplicationCloseDate?: string;
  };
}

async function fetchUsajobs(keyword: string): Promise<FeedItem[]> {
  const email = process.env.USAJOBS_EMAIL;
  const key = process.env.USAJOBS_KEY;
  if (!email || !key) throw new Error("USAJOBS_EMAIL/USAJOBS_KEY not configured");
  const rows: FeedItem[] = [];
  let page = 1;
  for (;;) {
    const data = await getJson<{
      SearchResult?: {
        SearchResultItems?: UsajobsMatch[];
        SearchResultCountAll?: string;
      };
    }>(
      `https://data.usajobs.gov/api/search?Keyword=${encodeURIComponent(keyword)}&Page=${page}&ResultsPerPage=250`,
      {
        headers: {
          "User-Agent": email,
          "Authorization-Key": key,
        },
      }
    );
    const items = data.SearchResult?.SearchResultItems ?? [];
    for (const match of items) {
      const x = match.MatchedObjectDescriptor ?? {};
      if (!match.MatchedObjectId || !x.PositionURI) continue;
      rows.push({
        id: match.MatchedObjectId,
        kind: "job",
        title: x.PositionTitle ?? "",
        organization: x.OrganizationName ?? "USAJOBS",
        url: x.PositionURI,
        location: x.PositionLocationDisplay ?? "",
        deadline: (x.ApplicationCloseDate ?? "").slice(0, 10),
      });
    }
    const total = Number(data.SearchResult?.SearchResultCountAll ?? 0);
    if (rows.length >= total || items.length === 0) return rows;
    page += 1;
  }
}

interface SyncKeys {
  joobleApiKey?: string;
}

async function fetchSource(
  config: FeedSourceConfig,
  keys: SyncKeys = {}
): Promise<FeedItem[]> {
  if (config.adapter === "demo") return DEMO_ITEMS;
  if (config.adapter === "grants") {
    return fetchGrants(config.keyword || "education");
  }
  if (config.adapter === "usajobs") {
    return fetchUsajobs(config.keyword || "");
  }
  if (config.adapter === "jobtech") {
    const url = new URL("https://jobsearch.api.jobtechdev.se/search");
    if (config.keyword) url.searchParams.set("q", config.keyword);
    url.searchParams.set("limit", "100");
    const data = await getJson<{
      hits?: {
        id?: string;
        headline?: string;
        employer?: { name?: string };
        workplace_address?: { municipality?: string };
        application_details?: { url?: string; application_deadline?: string };
        removed?: boolean;
      }[];
    }>(url.toString());
    return (data.hits ?? [])
      .filter((x) => !x.removed && x.id && x.headline)
      .map((x) => ({
        id: x.id ?? "",
        kind: "job" as const,
        title: x.headline ?? "",
        organization:
          x.employer?.name ?? "Swedish Public Employment Service",
        url: x.application_details?.url ?? "",
        location: x.workplace_address?.municipality ?? "",
        deadline: (x.application_details?.application_deadline ?? "").slice(0, 10),
      }))
      .filter((x) => Boolean(x.url));
  }
  if (config.adapter === "jooble") {
    const apiKey = keys.joobleApiKey || process.env.JOOBLE_API_KEY;
    if (!apiKey) throw new Error("no Jooble API key");
    const data = await getJson<{
      jobs?: {
        title?: string;
        company?: string;
        location?: string;
        link?: string;
      }[];
    }>(`https://jooble.org/api/${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        keywords: config.keyword || "",
        location: config.organization || "",
        page: 1,
      }),
    });
    return (data.jobs ?? [])
      .filter((x) => x.title && x.link)
      .map((x) => ({
        id: x.link ?? x.title ?? "",
        kind: "job" as const,
        title: x.title ?? "",
        organization: x.company || config.organization || "Jooble",
        url: x.link ?? "",
        location: x.location ?? "",
      }));
  }
  const board = config.board ?? "";
  if (!/^[\w.-]+$/.test(board)) throw new Error("Invalid board name");
  const org = config.organization ?? board;
  if (config.adapter === "greenhouse") {
    const data = await getJson<{
      jobs?: {
        id?: number;
        title?: string;
        absolute_url?: string;
        location?: { name?: string };
      }[];
    }>(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs`);
    return (data.jobs ?? [])
      .filter((x) => x.title && x.absolute_url)
      .map((x) => ({
        id: String(x.id ?? x.title),
        kind: "job" as const,
        title: x.title ?? "",
        organization: org,
        url: x.absolute_url ?? "",
        location: x.location?.name ?? "",
      }));
  }
  if (config.adapter === "ashby") {
    const data = await getJson<{
      jobs?: {
        title?: string;
        jobUrl?: string;
        location?: string;
        isListed?: boolean;
      }[];
    }>(`https://api.ashbyhq.com/posting-api/job-board/${board}`);
    return (data.jobs ?? [])
      .filter((x) => x.isListed === true && x.title && x.jobUrl)
      .map((x) => ({
        id: x.jobUrl ?? x.title ?? "",
        kind: "job" as const,
        title: x.title ?? "",
        organization: org,
        url: x.jobUrl ?? "",
        location: x.location ?? "",
      }));
  }
  if (config.adapter === "lever") {
    const host =
      config.region === "eu" ? "api.eu.lever.co" : "api.lever.co";
    const rows: FeedItem[] = [];
    for (;;) {
      const page = await getJson<
        {
          id?: string;
          text?: string;
          hostedUrl?: string;
          categories?: { location?: string };
        }[]
      >(`https://${host}/v0/postings/${board}?mode=json&limit=100&skip=${rows.length}`);
      for (const x of page) {
        if (!x.id || !x.text || !x.hostedUrl) continue;
        rows.push({
          id: x.id,
          kind: "job",
          title: x.text,
          organization: org,
          url: x.hostedUrl,
          location: x.categories?.location ?? "",
        });
      }
      if (page.length < 100) return rows;
    }
  }
  throw new Error(`Unknown adapter ${config.adapter}`);
}

export interface SyncResult {
  source: string;
  count: number;
  error?: string;
  deadlineUpdates?: number;
}

export async function syncAllSources(
  keys: SyncKeys = {}
): Promise<SyncResult[]> {
  const configs = await loadSourceConfig();
  const results = await Promise.all(
    configs.map(async (config): Promise<SyncResult> => {
      try {
        const rows = await fetchSource(config, keys);
        for (const row of rows) canonicalUrl(row.canonical_url || row.url);
        const { count, deadlineChanges } = await snapshotSource(
          config.name,
          rows
        );
        const deadlineUpdates = await recordDeadlineChanges(deadlineChanges);
        return { source: config.name, count, deadlineUpdates };
      } catch (err) {
        await snapshotFailed(config.name);
        return {
          source: config.name,
          count: 0,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    })
  );
  return results;
}

export async function ensureSeeded(): Promise<void> {
  const existing = await listFeedItems();
  if (existing.length > 0) return;
  await snapshotSource("Demo examples", DEMO_ITEMS);
}
