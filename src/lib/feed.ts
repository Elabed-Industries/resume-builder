export type FeedKind = "job" | "internship" | "scholarship" | "grant";

export type EducationLevel = "highschool" | "bachelor" | "master" | "phd";

export interface FeedItem {
  id: string;
  kind: FeedKind;
  title: string;
  organization: string;
  url: string;
  canonical_url?: string;
  location?: string;
  deadline?: string;
  min_years?: number;
  min_education?: EducationLevel;
  nationalities?: string[];
  skills?: string[];
}

export interface FeedProfile {
  skills: string;
  location: string;
  years: string;
  nationality: string;
  kind: string;
  education: string;
}

export const EDUCATION_RANK: Record<string, number> = {
  "": 0,
  highschool: 1,
  bachelor: 2,
  master: 3,
  phd: 4,
};

export interface FeedUserState {
  dismissed: Set<string>;
  saved: Set<string>;
}

export interface FeedSourceConfig {
  name: string;
  adapter:
    | "demo"
    | "json"
    | "grants"
    | "usajobs"
    | "greenhouse"
    | "lever"
    | "ashby"
    | "jobtech"
    | "jooble";
  keyword?: string;
  board?: string;
  organization?: string;
  region?: string;
  path?: string;
}

export interface RankedItem extends FeedItem {
  canonical: string;
  sources: string[];
  last_checked: string;
  matches: string[];
  pending: string[];
  score: number;
  saved?: boolean;
}

export interface FeedThread {
  id: number;
  url: string;
  title: string;
  org: string;
  stage: string;
  seen: number;
  latest: number;
  unread: number;
}

export interface FeedEvent {
  id: number;
  thread: number;
  kind: string;
  body: string;
  created: string;
}

export const FEED_STAGES = [
  "Matched",
  "Preparing",
  "Submitted",
  "Under review",
  "Interview",
  "Offer",
  "Closed",
] as const;

export function canonicalUrl(url: string): string {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Invalid opportunity URL");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Invalid opportunity URL");
  }
  const params = new URLSearchParams();
  for (const [k, v] of parsed.searchParams.entries()) {
    const key = k.toLowerCase();
    if (!key.startsWith("utm_") && key !== "fbclid") params.set(k, v);
  }
  params.sort();
  const query = params.toString();
  return `${parsed.protocol}//${parsed.host.toLowerCase()}${parsed.pathname}${query ? `?${query}` : ""}`;
}

function wordHit(content: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<!\\w)${escaped}(?!\\w)`).test(content);
}

export function rankFeed(
  items: { source: string; seen: string; item: FeedItem }[],
  profile: FeedProfile,
  state: FeedUserState = { dismissed: new Set(), saved: new Set() }
): RankedItem[] {
  const groups = new Map<string, RankedItem>();
  for (const { source, seen, item } of items) {
    let canonical: string;
    try {
      canonical = canonicalUrl(item.canonical_url || item.url);
    } catch {
      continue;
    }
    if (state.dismissed.has(canonical)) continue;
    let group = groups.get(canonical);
    if (!group) {
      group = {
        ...item,
        canonical,
        sources: [],
        last_checked: seen,
        matches: [],
        pending: [],
        score: 0,
      };
      groups.set(canonical, group);
    }
    if (!group.sources.includes(source)) group.sources.push(source);
    if (seen > group.last_checked) group.last_checked = seen;
    const fields = [
      "deadline",
      "nationalities",
      "min_years",
      "skills",
      "location",
    ] as const;
    for (const field of fields) {
      const value = item[field];
      if (value && !group[field]) {
        (group as unknown as Record<string, unknown>)[field] = value;
      }
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const ranked: RankedItem[] = [];
  for (const row of groups.values()) {
    if (profile.kind && row.kind !== profile.kind) continue;
    if (row.deadline && row.deadline < today) continue;

    const pending: string[] = [];
    const allowed = (row.nationalities ?? []).map((x) => x.toLowerCase());
    const nationality = (profile.nationality || "").trim().toLowerCase();
    if (allowed.length > 0 && nationality && !allowed.includes(nationality)) {
      continue;
    }
    if (allowed.length > 0 && !nationality) {
      pending.push("Confirm citizenship");
    }

    const years = profile.years.trim();
    if (row.min_years != null) {
      if (years === "") {
        pending.push("Confirm experience");
      } else if (Number(years) < row.min_years) {
        continue;
      }
    }

    const requiredEducation = row.min_education
      ? (EDUCATION_RANK[row.min_education] ?? 0)
      : null;
    if (requiredEducation !== null) {
      const userEducation = EDUCATION_RANK[profile.education] ?? 0;
      if (profile.education === "") {
        pending.push("Confirm education");
      } else if (userEducation < requiredEducation) {
        continue;
      }
    }

    const terms = profile.skills
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const content = [row.title, ...(row.skills ?? [])].join(" ").toLowerCase();
    const matches = [...new Set(terms.filter((t) => wordHit(content, t)))].sort();

    const location = (profile.location || "").trim().toLowerCase();
    const local = Boolean(
      location && (row.location ?? "").toLowerCase().includes(location)
    );

    ranked.push({
      ...row,
      matches,
      pending,
      score: 2 * matches.length + (local ? 1 : 0),
      saved: state.saved.has(row.canonical),
    });
  }

  return ranked.sort(
    (a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.url.localeCompare(b.url)
  );
}
