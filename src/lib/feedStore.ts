import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import {
  FEED_STAGES,
  canonicalUrl,
  type FeedEvent,
  type FeedItem,
  type FeedProfile,
  type FeedSourceConfig,
  type FeedThread,
} from "./feed";

const DATA_DIR = path.join(process.cwd(), "data");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(path.join(DATA_DIR, file), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(
    path.join(DATA_DIR, file),
    JSON.stringify(value, null, 2),
    "utf8"
  );
}

interface SnapshotStore {
  [source: string]: {
    seen: string;
    items: FeedItem[];
  };
}

export function validateItem(item: FeedItem): FeedItem {
  if (
    !item.id ||
    !item.kind ||
    !item.title ||
    !item.organization ||
    !item.url
  ) {
    throw new Error("Missing required field");
  }
  canonicalUrl(item.canonical_url || item.url);
  for (const field of ["skills", "nationalities"] as const) {
    const value = item[field];
    if (
      value !== undefined &&
      (!Array.isArray(value) || value.some((v) => typeof v !== "string"))
    ) {
      throw new Error(`${field} must be a list of strings`);
    }
  }
  if (item.min_years != null) Number(item.min_years);
  return item;
}

export interface DeadlineChange {
  url: string;
  title: string;
  from: string;
  to: string;
}

export async function snapshotSource(
  source: string,
  items: FeedItem[]
): Promise<{ count: number; deadlineChanges: DeadlineChange[] }> {
  const store = await readJson<SnapshotStore>("feed-items.json", {});
  for (const item of items) validateItem(item);
  const now = new Date().toISOString();
  const prior = store[source];
  const deadlineChanges: DeadlineChange[] = [];
  if (prior) {
    const keyOf = (i: FeedItem): string => {
      try {
        return canonicalUrl(i.canonical_url || i.url);
      } catch {
        return i.url;
      }
    };
    const oldDeadlines = new Map(
      prior.items.map((i) => [keyOf(i), i.deadline ?? ""])
    );
    for (const item of items) {
      const key = keyOf(item);
      const from = oldDeadlines.get(key);
      if (from !== undefined && (item.deadline ?? "") !== from) {
        deadlineChanges.push({
          url: key,
          title: item.title,
          from: from || "(none)",
          to: item.deadline || "(none)",
        });
      }
    }
  }
  store[source] = { seen: now, items };
  await writeJson("feed-items.json", store);
  return { count: items.length, deadlineChanges };
}

export async function snapshotFailed(source: string): Promise<void> {
  const store = await readJson<SnapshotStore>("feed-items.json", {});
  const prior = store[source];
  if (prior) {
    store[source] = { ...prior, seen: new Date().toISOString() };
    await writeJson("feed-items.json", store);
  }
}

export async function listFeedItems(): Promise<
  { source: string; seen: string; item: FeedItem }[]
> {
  const store = await readJson<SnapshotStore>("feed-items.json", {});
  return Object.entries(store).flatMap(([source, entry]) =>
    entry.items.map((item) => ({ source, seen: entry.seen, item }))
  );
}

export async function loadSourceConfig(): Promise<FeedSourceConfig[]> {
  const custom = await readJson<FeedSourceConfig[] | null>(
    "feed-sources.json",
    null
  );
  if (Array.isArray(custom)) return custom;
  return [
    { name: "Demo examples", adapter: "demo" },
    {
      name: "Grants.gov • education grants for individuals",
      adapter: "grants",
      keyword: "education",
    },
    {
      name: "Sweden JobSearch (JobTech, CC0)",
      adapter: "jobtech",
    },
  ];
}

interface ProfileStore {
  profile: FeedProfile;
  dismissed: { url: string; reason: string; at: string }[];
  saved: string[];
}

const EMPTY_PROFILE: FeedProfile = {
  skills: "",
  location: "",
  years: "",
  nationality: "",
  kind: "",
  education: "",
};

async function readProfileStore(): Promise<ProfileStore> {
  return readJson<ProfileStore>("feed-profile.json", {
    profile: EMPTY_PROFILE,
    dismissed: [],
    saved: [],
  });
}

export async function getProfileState(): Promise<{
  profile: FeedProfile;
  dismissed: Set<string>;
  saved: Set<string>;
}> {
  const store = await readProfileStore();
  return {
    profile: store.profile,
    dismissed: new Set(store.dismissed.map((d) => d.url)),
    saved: new Set(store.saved),
  };
}

export async function saveProfile(profile: FeedProfile): Promise<void> {
  const store = await readProfileStore();
  store.profile = profile;
  await writeJson("feed-profile.json", store);
}

export async function dismissOpportunity(
  url: string,
  reason: string
): Promise<void> {
  const store = await readProfileStore();
  if (!store.dismissed.some((d) => d.url === url)) {
    store.dismissed.push({
      url,
      reason: reason.slice(0, 40),
      at: new Date().toISOString(),
    });
    await writeJson("feed-profile.json", store);
  }
}

export async function setSaved(url: string, saved: boolean): Promise<void> {
  const store = await readProfileStore();
  const filtered = store.saved.filter((u) => u !== url);
  store.saved = saved ? [...filtered, url] : filtered;
  await writeJson("feed-profile.json", store);
}

interface ThreadStore {
  nextId: number;
  threads: (FeedThread & { sources?: string[] })[];
  events: FeedEvent[];
}

async function readThreads(): Promise<ThreadStore> {
  return readJson<ThreadStore>("feed-threads.json", {
    nextId: 1,
    threads: [],
    events: [],
  });
}

async function writeThreads(store: ThreadStore): Promise<void> {
  await writeJson("feed-threads.json", store);
}

export async function recordMatches(
  rows: { canonical: string; title: string; organization: string; matches: string[]; pending: string[]; score: number }[],
  dismissed: Set<string> = new Set()
): Promise<void> {
  const store = await readThreads();
  for (const row of rows) {
    if (row.score <= 0 || dismissed.has(row.canonical)) continue;
    const existing = store.threads.find((t) => t.url === row.canonical);
    if (existing) continue;
    const id = store.nextId++;
    store.threads.push({
      id,
      url: row.canonical,
      title: row.title,
      org: row.organization,
      stage: "Matched",
      seen: 0,
      latest: 0,
      unread: 0,
    });
    const reason = row.matches.join(", ") || "preferred location";
    let body = `New match · ${reason}`;
    if (row.pending.length > 0) body += ` · ${row.pending.join(", ")}`;
    store.events.push({
      id: store.events.length + 1,
      thread: id,
      kind: "match",
      body,
      created: new Date().toISOString(),
    });
  }
  for (const t of store.threads) {
    const latest = Math.max(
      0,
      ...store.events.filter((e) => e.thread === t.id).map((e) => e.id)
    );
    t.latest = latest;
    t.unread = Math.max(0, store.events.filter((e) => e.thread === t.id && e.id > t.seen).length);
  }
  await writeThreads(store);
}

export async function recordDeadlineChanges(
  changes: DeadlineChange[]
): Promise<number> {
  if (changes.length === 0) return 0;
  const store = await readThreads();
  let recorded = 0;
  for (const change of changes) {
    const thread = store.threads.find((t) => t.url === change.url);
    if (!thread) continue;
    const body = `Deadline changed: ${change.from} → ${change.to}`;
    if (store.events.some((e) => e.thread === thread.id && e.body === body)) {
      continue;
    }
    store.events.push({
      id: store.events.length + 1,
      thread: thread.id,
      kind: "update",
      body,
      created: new Date().toISOString(),
    });
    recorded += 1;
  }
  for (const t of store.threads) {
    const latest = Math.max(
      0,
      ...store.events.filter((e) => e.thread === t.id).map((e) => e.id)
    );
    t.latest = latest;
    t.unread = Math.max(
      0,
      store.events.filter((e) => e.thread === t.id && e.id > t.seen).length
    );
  }
  await writeThreads(store);
  return recorded;
}

export async function listThreads(): Promise<FeedThread[]> {
  const store = await readThreads();
  return store.threads.map((t) => ({
    id: t.id,
    url: t.url,
    title: t.title,
    org: t.org,
    stage: t.stage,
    seen: t.seen,
    latest: t.latest,
    unread: t.unread,
  }));
}

export async function listEvents(threadId: number): Promise<FeedEvent[]> {
  const store = await readThreads();
  return store.events.filter((e) => e.thread === threadId);
}

export async function markSeen(threadId: number, through: number): Promise<void> {
  const store = await readThreads();
  const thread = store.threads.find((t) => t.id === threadId);
  if (!thread) throw new Error("Thread not found");
  thread.seen = Math.max(thread.seen, through);
  await writeThreads(store);
}

export async function setStage(threadId: number, stage: string): Promise<void> {
  if (!(FEED_STAGES as readonly string[]).includes(stage)) {
    throw new Error("Invalid stage");
  }
  const store = await readThreads();
  const thread = store.threads.find((t) => t.id === threadId);
  if (!thread) throw new Error("Thread not found");
  if (thread.stage !== stage) {
    thread.stage = stage;
    store.events.push({
      id: store.events.length + 1,
      thread: threadId,
      kind: "stage",
      body: stage,
      created: new Date().toISOString(),
    });
  }
  await writeThreads(store);
}

export async function addNote(threadId: number, body: string): Promise<void> {
  const note = body.trim().slice(0, 2000);
  if (!note) throw new Error("Empty note");
  const store = await readThreads();
  if (!store.threads.some((t) => t.id === threadId)) {
    throw new Error("Thread not found");
  }
  store.events.push({
    id: store.events.length + 1,
    thread: threadId,
    kind: "note",
    body: note,
    created: new Date().toISOString(),
  });
  await writeThreads(store);
}
