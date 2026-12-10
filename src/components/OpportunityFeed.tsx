"use client";

import { useCallback, useEffect, useState } from "react";
import type { Job } from "@/lib/types";
import { FEED_STAGES, type FeedEvent, type FeedThread, type RankedItem } from "@/lib/feed";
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

export default function OpportunityFeed({ busy, onRun }: OpportunityFeedProps) {
  const [profile, setProfile] = useState({
    skills: "",
    location: "",
    years: "",
    nationality: "",
    kind: "",
  });
  const [rows, setRows] = useState<RankedItem[]>([]);
  const [threads, setThreads] = useState<FeedThread[]>([]);
  const [openThread, setOpenThread] = useState<number | null>(null);
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResults, setSyncResults] = useState<SyncResult[] | null>(null);

  const load = useCallback(
    async (p = profile) => {
      setLoading(true);
      try {
        const params = new URLSearchParams(
          Object.entries(p).filter(([, v]) => v.trim() !== "")
        );
        const res = await fetch(`/api/feed?${params.toString()}`);
        const data = (await res.json()) as { rows?: RankedItem[] };
        setRows(data.rows ?? []);
        const t = await fetch("/api/feed/threads");
        const td = (await t.json()) as { threads?: FeedThread[] };
        setThreads(td.threads ?? []);
      } catch {
        setRows([]);
      } finally {
        setLoading(false);
      }
    },
    [profile]
  );

  useEffect(() => {
    const initial = { skills: "", location: "", years: "", nationality: "", kind: "" };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch needs the loading flag before the first await
    setLoading(true);
    fetch(`/api/feed?${new URLSearchParams()}`)
      .then((r) => r.json() as Promise<{ rows?: RankedItem[] }>)
      .then((data) => setRows(data.rows ?? []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
    fetch("/api/feed/threads")
      .then((r) => r.json() as Promise<{ threads?: FeedThread[] }>)
      .then((td) => setThreads(td.threads ?? []))
      .catch(() => setThreads([]));
    void initial;
  }, []);

  async function saveProfile() {
    await load(profile);
  }

  async function syncSources() {
    setSyncing(true);
    setSyncResults(null);
    try {
      const res = await fetch("/api/feed/sync", { method: "POST" });
      const data = (await res.json()) as { results?: SyncResult[] };
      setSyncResults(data.results ?? []);
      await load();
    } catch {
      setSyncResults([{ source: "sync", count: 0, error: "Sync request failed." }]);
    } finally {
      setSyncing(false);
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
          <Button variant="primary" onClick={saveProfile} disabled={loading}>
            {loading ? "Ranking…" : "Rank"}
          </Button>
          <Button onClick={syncSources} disabled={syncing}>
            {syncing ? "Syncing…" : "⟳ Sync sources"}
          </Button>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Snapshot feed with eligibility ranking: citizenship and experience
          restrictions are enforced or flagged, skill terms and preferred
          location raise the score. Sources: demo, Grants.gov (education,
          individuals) — add boards in <code>data/feed-sources.json</code>
          (greenhouse, lever, ashby, usajobs, grants, json).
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

      {rows.length > 0 && (
        <div className="space-y-2">
          {rows.map((row) => {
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
          })}
        </div>
      )}

      {rows.length === 0 && !loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 shadow-sm">
          No matching opportunities. Try fewer filters or sync more sources.
        </div>
      )}
    </div>
  );
}
