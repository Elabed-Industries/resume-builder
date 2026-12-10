"use client";

import { useCallback, useEffect, useState } from "react";
import type { Job } from "@/lib/types";
import { loadUserConnectors } from "@/lib/connectors";
import {
  FEED_STAGES,
  type FeedEvent,
  type FeedProfile,
  type FeedThread,
  type RankedItem,
} from "@/lib/feed";
import { Button, Field, TextInput } from "./ui";

interface OpportunityFeedProps {
  busy: boolean;
  onRun: (jobs: Job[]) => void;
}

interface SyncResult {
  source: string;
  count: number;
  error?: string;
}

const EDUCATION_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "highschool", label: "High school" },
  { value: "bachelor", label: "Bachelor" },
  { value: "master", label: "Master" },
  { value: "phd", label: "PhD" },
];

const DISMISS_REASONS = [
  { value: "location", label: "Wrong location/country" },
  { value: "field", label: "Wrong field" },
  { value: "deadline", label: "Deadline too soon" },
  { value: "funding", label: "Not enough funding" },
  { value: "requirements", label: "I don't meet requirements" },
  { value: "applied", label: "Already applied" },
];

const EMPTY_PUBLISHER = {
  organization: "",
  title: "",
  url: "",
  kind: "scholarship",
  location: "",
  deadline: "",
  min_education: "",
  skills: "",
};

export default function OpportunityFeed({ busy, onRun }: OpportunityFeedProps) {
  const [profile, setProfile] = useState<FeedProfile>({
    skills: "",
    location: "",
    years: "",
    nationality: "",
    kind: "",
    education: "",
  });
  const [rows, setRows] = useState<RankedItem[]>([]);
  const [savedRows, setSavedRows] = useState<RankedItem[]>([]);
  const [threads, setThreads] = useState<FeedThread[]>([]);
  const [openThread, setOpenThread] = useState<number | null>(null);
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResults, setSyncResults] = useState<SyncResult[] | null>(null);
  const [dismissFor, setDismissFor] = useState<string | null>(null);
  const [showSaved, setShowSaved] = useState(false);
  const [showPublisher, setShowPublisher] = useState(false);
  const [publisher, setPublisher] = useState(EMPTY_PUBLISHER);
  const [publishStatus, setPublishStatus] = useState("");

  const load = useCallback(async (p: FeedProfile | null) => {
    setLoading(true);
    try {
      const res = p
        ? await fetch("/api/feed", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(p),
          })
        : await fetch("/api/feed");
      const data = (await res.json()) as {
        rows?: RankedItem[];
        saved?: RankedItem[];
        profile?: FeedProfile;
      };
      setRows(data.rows ?? []);
      setSavedRows(data.saved ?? []);
      if (data.profile) setProfile(data.profile);
      const t = await fetch("/api/feed/threads");
      const td = (await t.json()) as { threads?: FeedThread[] };
      setThreads(td.threads ?? []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch needs the loading flag before the first await
    setLoading(true);
    fetch("/api/feed")
      .then((r) => r.json() as Promise<{ rows?: RankedItem[]; saved?: RankedItem[]; profile?: FeedProfile }>)
      .then((data) => {
        setRows(data.rows ?? []);
        setSavedRows(data.saved ?? []);
        if (data.profile) setProfile(data.profile);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
    fetch("/api/feed/threads")
      .then((r) => r.json() as Promise<{ threads?: FeedThread[] }>)
      .then((td) => setThreads(td.threads ?? []))
      .catch(() => setThreads([]));
  }, []);

  async function sendFeedback(url: string, action: string, reason?: string) {
    await fetch("/api/feed/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, action, reason }),
    });
    setDismissFor(null);
    await load(profile);
  }

  async function syncSources() {
    setSyncing(true);
    setSyncResults(null);
    try {
      const res = await fetch("/api/feed/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectors: loadUserConnectors() }),
      });
      const data = (await res.json()) as { results?: SyncResult[] };
      setSyncResults(data.results ?? []);
      await load(profile);
    } catch {
      setSyncResults([{ source: "sync", count: 0, error: "Sync request failed." }]);
    } finally {
      setSyncing(false);
    }
  }

  async function submitPublisher() {
    setPublishStatus("Publishing…");
    try {
      const res = await fetch("/api/feed/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...publisher,
          skills: publisher.skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = (await res.json()) as { error?: string; url?: string };
      if (!res.ok || data.error) {
        setPublishStatus(`Failed: ${data.error ?? res.status}`);
        return;
      }
      setPublishStatus(`Published to the shared index ✓`);
      setPublisher(EMPTY_PUBLISHER);
      await load(profile);
    } catch {
      setPublishStatus("Publish request failed.");
    }
  }

  async function openEvents(id: number) {
    if (openThread === id) {
      setOpenThread(null);
      return;
    }
    setOpenThread(id);
    const res = await fetch(`/api/feed/threads?id=${id}`);
    const data = (await res.json()) as { events?: FeedEvent[] };
    setEvents(data.events ?? []);
    await fetch("/api/feed/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "seen", through: 999999 }),
    });
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, unread: 0, seen: t.latest } : t))
    );
  }

  async function updateThread(id: number, action: string, value?: string) {
    await fetch("/api/feed/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, value }),
    });
    if (action === "stage") {
      setThreads((prev) =>
        prev.map((t) => (t.id === id ? { ...t, stage: value ?? t.stage } : t))
      );
      const res = await fetch(`/api/feed/threads?id=${id}`);
      const data = (await res.json()) as { events?: FeedEvent[] };
      setEvents(data.events ?? []);
    } else if (action === "note") {
      setNote("");
      const res = await fetch(`/api/feed/threads?id=${id}`);
      const data = (await res.json()) as { events?: FeedEvent[] };
      setEvents(data.events ?? []);
    }
  }

  function buildApplication(row: RankedItem) {
    const job: Job = {
      id: `feed-${row.canonical}`,
      source: row.sources.join(", "),
      title: row.title,
      company: row.organization,
      location: row.location ?? "",
      url: row.url,
      description: [
        row.deadline ? `Deadline: ${row.deadline}.` : "",
        row.min_years != null ? `Minimum years: ${row.min_years}.` : "",
        (row.skills ?? []).length > 0 ? `Skills: ${row.skills!.join(", ")}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
      postedAt: row.last_checked.slice(0, 10),
      tags: row.skills ?? [],
    };
    onRun([job]);
  }

  function renderRow(row: RankedItem) {
    const thread = threads.find((t) => t.url === row.canonical);
    return (
      <div
        key={row.canonical}
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">
            {row.score}
          </span>
          <a
            href={row.url}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-slate-900 hover:text-blue-600"
          >
            {row.title}
          </a>
          <span className="text-xs text-slate-500">
            {row.organization} · {row.kind}
            {row.location ? ` · ${row.location}` : ""}
            {row.deadline ? ` · closes ${row.deadline}` : ""}
          </span>
          {row.saved && (
            <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-semibold text-yellow-700">
              ★ Saved
            </span>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
          {row.sources.map((s) => (
            <span
              key={s}
              className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600"
            >
              {s}
            </span>
          ))}
          {row.matches.map((m) => (
            <span
              key={m}
              className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700"
            >
              {m}
            </span>
          ))}
          {row.pending.map((p) => (
            <span
              key={p}
              className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700"
            >
              ⚠ {p}
            </span>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() => buildApplication(row)}
            disabled={busy}
          >
            🤖 Build application
          </Button>
          <Button
            onClick={() =>
              sendFeedback(row.url, row.saved ? "unsave" : "save")
            }
          >
            {row.saved ? "★ Unsave" : "☆ Save"}
          </Button>
          {!row.saved && (
            <Button onClick={() => setDismissFor(dismissFor === row.canonical ? null : row.canonical)}>
              Not for me
            </Button>
          )}
          {thread && (
            <>
              <select
                value={thread.stage}
                onChange={(e) =>
                  updateThread(thread.id, "stage", e.target.value)
                }
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                {FEED_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <Button onClick={() => openEvents(thread.id)}>
                {openThread === thread.id
                  ? "Hide journal"
                  : `Journal${thread.unread > 0 ? ` (${thread.unread} new)` : ""}`}
              </Button>
            </>
          )}
        </div>
        {dismissFor === row.canonical && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 text-xs">
            <span className="font-semibold text-slate-700">
              Why is this not for you?
            </span>
            {DISMISS_REASONS.map((r) => (
              <button
                key={r.value}
                onClick={() => sendFeedback(row.url, "dismiss", r.value)}
                className="rounded-full border border-slate-300 bg-white px-2.5 py-1 hover:border-slate-500"
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
        {openThread === thread?.id && (
          <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3 text-xs">
            {events.map((e) => (
              <div key={e.id} className="flex gap-2">
                <span className="shrink-0 font-mono text-slate-400">
                  {e.created.slice(0, 16).replace("T", " ")}
                </span>
                <span
                  className={
                    e.kind === "stage"
                      ? "font-semibold text-blue-700"
                      : "text-slate-700"
                  }
                >
                  {e.body}
                </span>
              </div>
            ))}
            <div className="flex gap-2 pt-1">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a note…"
                className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <Button
                onClick={() => updateThread(thread.id, "note", note)}
                disabled={!note.trim()}
              >
                Save
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const visibleRows = showSaved ? savedRows : rows;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Skills (comma-separated)" className="min-w-0 flex-1">
            <TextInput
              value={profile.skills}
              onChange={(v) => setProfile({ ...profile, skills: v })}
              placeholder="Python, SQL"
            />
          </Field>
          <Field label="Location">
            <TextInput
              value={profile.location}
              onChange={(v) => setProfile({ ...profile, location: v })}
              placeholder="Cairo"
            />
          </Field>
          <Field label="Years of experience">
            <TextInput
              value={profile.years}
              onChange={(v) => setProfile({ ...profile, years: v })}
              placeholder="2"
            />
          </Field>
          <Field label="Nationality (ISO code)">
            <TextInput
              value={profile.nationality}
              onChange={(v) => setProfile({ ...profile, nationality: v })}
              placeholder="EG"
            />
          </Field>
          <Field label="Highest education">
            <select
              value={profile.education}
              onChange={(e) =>
                setProfile({ ...profile, education: e.target.value })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              {EDUCATION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Type">
            <select
              value={profile.kind}
              onChange={(e) => setProfile({ ...profile, kind: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="">All</option>
              <option value="job">Jobs</option>
              <option value="internship">Internships</option>
              <option value="scholarship">Scholarships</option>
              <option value="grant">Grants</option>
            </select>
          </Field>
          <Button variant="primary" onClick={() => load(profile)} disabled={loading}>
            {loading ? "Ranking…" : "Rank"}
          </Button>
          <Button onClick={syncSources} disabled={syncing}>
            {syncing ? "Syncing…" : "↻ Sync sources"}
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={showSaved}
              onChange={(e) => setShowSaved(e.target.checked)}
            />
            ★ Saved only ({savedRows.length})
          </label>
          <button
            onClick={() => setShowPublisher(!showPublisher)}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            {showPublisher ? "▲ Hide publisher form" : "▼ University / employer? Publish an opportunity"}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Shared background index with a per-user feed: one card per canonical
          opportunity even if listed in five places, eligibility checked before
          similarity, dismissed opportunities never resurface, and you get a
          new alert only if the deadline changes. Sources: JobTech Sweden (CC0),
          Grants.gov, USAJOBS, Greenhouse/Lever/Ashby boards — with your own
          Jooble key via Connectors.
        </p>
        {syncResults && (
          <p className="mt-2 text-xs text-slate-500">
            {syncResults
              .map(
                (r) =>
                  `${r.source}: ${r.error ? `failed (${r.error})` : `${r.count} listings`}`
              )
              .join(" · ")}
          </p>
        )}
      </div>

      {showPublisher && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">
            Publisher connector — submit an opportunity to the shared index
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Universities, funders, and employers without an API can post here.
            Deadline changes are tracked and re-notified to matched users.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Organization *">
              <TextInput
                value={publisher.organization}
                onChange={(v) => setPublisher({ ...publisher, organization: v })}
                placeholder="Cairo University"
              />
            </Field>
            <Field label="Title *">
              <TextInput
                value={publisher.title}
                onChange={(v) => setPublisher({ ...publisher, title: v })}
                placeholder="Funded MSc in Data Science"
              />
            </Field>
            <Field label="Application URL *" className="sm:col-span-2">
              <TextInput
                value={publisher.url}
                onChange={(v) => setPublisher({ ...publisher, url: v })}
                placeholder="https://example.edu/apply"
              />
            </Field>
            <Field label="Type">
              <select
                value={publisher.kind}
                onChange={(e) =>
                  setPublisher({ ...publisher, kind: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="job">Job</option>
                <option value="internship">Internship</option>
                <option value="scholarship">Scholarship</option>
                <option value="grant">Grant</option>
              </select>
            </Field>
            <Field label="Location">
              <TextInput
                value={publisher.location}
                onChange={(v) => setPublisher({ ...publisher, location: v })}
                placeholder="Cairo"
              />
            </Field>
            <Field label="Deadline (YYYY-MM-DD)">
              <TextInput
                value={publisher.deadline}
                onChange={(v) => setPublisher({ ...publisher, deadline: v })}
                placeholder="2026-03-01"
              />
            </Field>
            <Field label="Minimum education">
              <select
                value={publisher.min_education}
                onChange={(e) =>
                  setPublisher({ ...publisher, min_education: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                {EDUCATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Skills (comma-separated)" className="sm:col-span-2">
              <TextInput
                value={publisher.skills}
                onChange={(v) => setPublisher({ ...publisher, skills: v })}
                placeholder="machine learning, Python"
              />
            </Field>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <Button
              variant="primary"
              onClick={submitPublisher}
              disabled={!publisher.organization || !publisher.title || !publisher.url}
            >
              Publish opportunity
            </Button>
            {publishStatus && (
              <span className="text-xs text-slate-600">{publishStatus}</span>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">{visibleRows.map(renderRow)}</div>

      {visibleRows.length === 0 && !loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
          {showSaved
            ? "No saved opportunities yet. Use ☆ Save on feed cards."
            : "No matching opportunities. Try fewer filters or sync more sources."}
        </div>
      )}
    </div>
  );
}
