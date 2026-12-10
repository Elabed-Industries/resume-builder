"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Applications from "@/components/Applications";
import Autopilot from "@/components/Autopilot";
import Chat from "@/components/Chat";
import Editor from "@/components/Editor";
import JobSearch from "@/components/JobSearch";
import OpportunityFeed from "@/components/OpportunityFeed";
import ScholarshipSearch from "@/components/ScholarshipSearch";
import Preview, { TEMPLATE_META } from "@/components/Preview";
import { AdSlot, PremiumBadge, UpgradeModal } from "@/components/Premium";
import { Button, Modal, TextArea } from "@/components/ui";
import { usePlan } from "@/lib/plan";
import { DEFAULT_PREFERENCES, type Preferences } from "@/lib/matcher";
import { EMPTY_RESUME, SAMPLE_RESUME } from "@/lib/sample";
import type {
  AiRequestBody,
  Application,
  ApplicationKind,
  Job,
  Resume,
  Scholarship,
  TemplateId,
  WatchResponse,
} from "@/lib/types";

const STORAGE_KEY = "resume-ai-builder:v1";
const APPLICATIONS_KEY = "resume-ai-builder:applications:v1";
const PREFS_KEY = "resume-ai-builder:prefs:v1";
const SEEN_KEY = "resume-ai-builder:seen:v1";
const MAX_SEEN = 2000;
const MAX_LOG = 30;

type View = "chat" | "builder" | "jobs" | "scholarships" | "feed" | "applications";

export default function Home() {
  const [resume, setResume] = useState<Resume>(SAMPLE_RESUME);
  const [hydrated, setHydrated] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [modal, setModal] = useState<"none" | "notes" | "tailor">("none");
  const [notes, setNotes] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [zoom, setZoom] = useState(0.7);
  const [view, setView] = useState<View>("chat");
  const [applications, setApplications] = useState<Application[]>([]);
  const [autopilotRunning, setAutopilotRunning] = useState(false);
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [agentLog, setAgentLog] = useState<string[]>([]);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const cycleRef = useRef<() => void>(() => {});
  const { isPremium, upgrade } = usePlan();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is browser-only, so it cannot be read during render
        setResume(JSON.parse(saved) as Resume);
      }
      const savedApps = localStorage.getItem(APPLICATIONS_KEY);
      if (savedApps) {
        setApplications(JSON.parse(savedApps) as Application[]);
      }
      const savedPrefs = localStorage.getItem(PREFS_KEY);
      if (savedPrefs) {
        setPrefs({ ...DEFAULT_PREFERENCES, ...(JSON.parse(savedPrefs) as Preferences) });
      }
      const savedSeen = localStorage.getItem(SEEN_KEY);
      if (savedSeen) {
        setSeenIds(JSON.parse(savedSeen) as string[]);
      }
    } catch {
      // ignore malformed saved data
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(resume));
  }, [resume, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(APPLICATIONS_KEY, JSON.stringify(applications));
  }, [applications, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(SEEN_KEY, JSON.stringify(seenIds.slice(0, MAX_SEEN)));
  }, [seenIds, hydrated]);

  const log = useCallback((line: string) => {
    const stamp = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    setAgentLog((prev) => [`[${stamp}] ${line}`, ...prev].slice(0, MAX_LOG));
  }, []);

  const update = useCallback((updater: (draft: Resume) => Resume) => {
    setResume((current) => updater(current));
  }, []);

  const callAi = useCallback(async <T,>(body: AiRequestBody): Promise<T> => {
    setAiError(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as T & { error?: string };
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      return data;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      setAiError(message);
      throw err;
    }
  }, []);

  function requirePremium(): boolean {
    if (isPremium) return true;
    setShowUpgrade(true);
    return false;
  }

  async function runGenerate() {
    if (!requirePremium()) return;
    setAiBusy("generate");
    try {
      const { resume: generated } = await callAi<{ resume: Resume }>({
        action: "generate",
        notes,
      });
      setResume({ ...generated, template: resume.template, accent: resume.accent });
      setModal("none");
      setNotes("");
    } catch {
      // error already surfaced
    } finally {
      setAiBusy(null);
    }
  }

  async function runTailor() {
    if (!requirePremium()) return;
    setAiBusy("tailor");
    try {
      const { resume: tailored } = await callAi<{ resume: Resume }>({
        action: "tailor",
        resume,
        jobDescription,
      });
      setResume({ ...tailored, template: resume.template, accent: resume.accent });
      setModal("none");
    } catch {
      // error already surfaced
    } finally {
      setAiBusy(null);
    }
  }

  const runCycle = useCallback(async () => {
    setAiError(null);
    try {
      const res = await fetch("/api/watch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, preferences: prefs, seenIds }),
      });
      const data = (await res.json()) as WatchResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      setSeenIds((prev) =>
        Array.from(new Set([...(data.seenIds ?? []), ...prev])).slice(0, MAX_SEEN)
      );
      const parts = [
        `checked ${data.checked} jobs`,
        `${data.fresh} new`,
        `${data.applications.length} package(s) generated`,
      ];
      if (data.sourceErrors.length) {
        parts.push(`source issues: ${data.sourceErrors.join(", ")}`);
      }
      if (data.applications.length) {
        setApplications((prev) => [...data.applications, ...prev]);
        for (const app of data.applications) {
          log(`✓ package ready: ${app.title} — ${app.company} (${app.matchScore ?? "?"}% match)`);
        }
        notifyBrowser(
          `🤖 ${data.applications.length} new application package${data.applications.length > 1 ? "s" : ""}`,
          data.applications
            .map((a) => `${a.title} — ${a.company}`)
            .join("\n")
        );
      }
      log(parts.join(" · "));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Watch cycle failed.";
      setAiError(message);
      log(`✗ ${message}`);
    }
  }, [resume, prefs, seenIds, log]);

  useEffect(() => {
    cycleRef.current = () => {
      void runCycle();
    };
  }, [runCycle]);

  useEffect(() => {
    if (!autopilotRunning) return;
    const id = setInterval(() => cycleRef.current(), prefs.intervalMinutes * 60_000);
    return () => clearInterval(id);
  }, [autopilotRunning, prefs.intervalMinutes]);

  async function runAgent(
    items: Job[] | Scholarship[],
    kind: ApplicationKind = "job"
  ) {
    if (!requirePremium()) return;
    setAiBusy("agent");
    setAiError(null);
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume,
          jobs: kind === "job" ? (items as Job[]) : [],
          scholarships:
            kind === "scholarship" ? (items as Scholarship[]) : [],
          kind,
        }),
      });
      const data = (await res.json()) as {
        applications?: Application[];
        errors?: { title: string; error: string }[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      if (data.applications?.length) {
        setApplications((prev) => [...data.applications!, ...prev]);
        setView("applications");
      }
      if (data.errors?.length) {
        setAiError(
          `Some jobs failed: ${data.errors.map((e) => `${e.title} (${e.error})`).join("; ")}`
        );
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Agent run failed.");
    } finally {
      setAiBusy(null);
    }
  }

  function loadIntoBuilder(app: Application) {
    setResume({
      ...app.resume,
      template: resume.template,
      accent: resume.accent,
    });
    setView("builder");
  }

  const aiDisabled = aiBusy !== null;

  const tabs: { id: View; label: string; icon: string; badge?: number }[] = [
    { id: "chat", label: "Companion", icon: "💬" },
    { id: "builder", label: "Builder", icon: "📄" },
    { id: "jobs", label: "Jobs", icon: "💼" },
    { id: "scholarships", label: "Scholarships", icon: "🎓" },
    { id: "feed", label: "Opportunities", icon: "📡" },
    { id: "applications", label: "Applications", icon: "📨", badge: applications.length },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 shadow-[0_1px_12px_rgba(15,23,42,0.04)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5">
          <h1 className="mr-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-base font-extrabold tracking-tight text-transparent">
            ResumeAI Builder
          </h1>
          <nav className="flex rounded-xl bg-slate-100 p-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  view === tab.id
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span aria-hidden className="text-xs">{tab.icon}</span>
                {tab.label}
                {tab.badge ? (
                  <span className="ml-0.5 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {isPremium ? (
              <PremiumBadge label="Premium ✓" />
            ) : (
              <button
                type="button"
                onClick={() => setShowUpgrade(true)}
                className="rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-105"
              >
                ✦ Go Premium
              </button>
            )}
          </div>
          {view === "builder" && (
            <>
              <Button
                variant="primary"
                onClick={() => setModal("notes")}
                disabled={aiDisabled}
                title="Describe your background in rough notes and let AI draft a full resume"
              >
                {aiBusy === "generate" ? <Spinner /> : isPremium ? "✨" : "🔒"} Generate from notes
              </Button>
              <Button
                variant="primary"
                onClick={() => setModal("tailor")}
                disabled={aiDisabled}
                title="Paste a job description and let AI tailor your resume to it"
              >
                {aiBusy === "tailor" ? <Spinner /> : isPremium ? "🎯" : "🔒"} Tailor to job
              </Button>
            </>
          )}
          {view === "builder" && (
            <>
              <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
              <button
                type="button"
                onClick={() => setShowTemplates(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
              >
                🎨 Templates
                <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-500">
                  {TEMPLATE_META.length}
                </span>
              </button>
              <label className="flex items-center gap-1.5 text-sm text-slate-600">
                Accent
                <input
                  type="color"
                  value={resume.accent}
                  onChange={(e) =>
                    update((draft) => ({ ...draft, accent: e.target.value }))
                  }
                  className="h-8 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
              </label>
              <div className="ml-auto flex items-center gap-2">
                <Link
                  href="/employer"
                  className="text-sm font-medium text-slate-500 hover:text-blue-600"
                >
                  For employers →
                </Link>
                <Button onClick={() => setResume(SAMPLE_RESUME)}>Sample</Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    if (confirm("Clear the resume and start from scratch?")) {
                      setResume({
                        ...EMPTY_RESUME,
                        template: resume.template,
                        accent: resume.accent,
                      });
                    }
                  }}
                >
                  Clear
                </Button>
                <Button variant="primary" onClick={() => window.print()}>
                  ⬇ Download PDF
                </Button>
              </div>
            </>
          )}
          {view === "jobs" && aiBusy === "agent" && (
            <span className="ml-auto inline-flex items-center gap-2 text-sm font-medium text-blue-600">
              <Spinner /> Agent is generating application packages…
            </span>
          )}
        </div>
        {aiError && (
          <div className="border-t border-red-100 bg-red-50 px-4 py-2 text-center text-sm text-red-700">
            {aiError}{" "}
            <button
              className="ml-2 font-semibold underline"
              onClick={() => setAiError(null)}
            >
              dismiss
            </button>
          </div>
        )}
      </header>

      {!isPremium && (
        <div className="mx-auto max-w-7xl px-4 pt-4">
          <AdSlot compact />
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6">
        {view === "chat" && (
          <Chat
            resume={resume}
            locked={!isPremium}
            onUpgrade={() => setShowUpgrade(true)}
            onApply={(next) =>
              setResume({ ...next, template: resume.template, accent: resume.accent })
            }
            onOpenBuilder={() => setView("builder")}
          />
        )}
        {view === "jobs" && (
          <div className="mx-auto max-w-3xl space-y-4">
            <Autopilot
              running={autopilotRunning}
              prefs={prefs}
              log={agentLog}
              busy={aiDisabled}
              onPrefsChange={setPrefs}
              onToggle={() => {
                const starting = !autopilotRunning;
                setAutopilotRunning((r) => !r);
                if (starting) {
                  log(`auto-pilot started: every ${prefs.intervalMinutes} min, query "${prefs.query || "(all)"}", threshold ${prefs.minScore}%`);
                  if (
                    typeof Notification !== "undefined" &&
                    Notification.permission === "default"
                  ) {
                    void Notification.requestPermission();
                  }
                } else {
                  log("auto-pilot stopped");
                }
              }}
              onRunOnce={() => cycleRef.current()}
            />
            <JobSearch busy={aiDisabled} onRun={(jobs) => runAgent(jobs, "job")} />
          </div>
        )}
        {view === "scholarships" && (
          <div className="mx-auto max-w-3xl">
            <ScholarshipSearch
              busy={aiDisabled}
              onRun={(scholarships) =>
                runAgent(scholarships, "scholarship")
              }
            />
          </div>
        )}
        {view === "feed" && (
          <div className="mx-auto max-w-3xl">
            <OpportunityFeed
              busy={aiDisabled}
              onRun={(jobs) => runAgent(jobs, "job")}
            />
          </div>
        )}
        {view === "applications" && (
          <div className="mx-auto max-w-3xl">
            <Applications
              applications={applications}
              onDelete={(id) =>
                setApplications((prev) => prev.filter((a) => a.id !== id))
              }
              onLoadIntoBuilder={loadIntoBuilder}
              onApplied={(id) =>
                setApplications((prev) =>
                  prev.map((a) =>
                    a.id === id
                      ? { ...a, applied: true, appliedAt: new Date().toISOString() }
                      : a
                  )
                )
              }
            />
          </div>
        )}
        {view === "builder" && (
          <div className="flex items-start gap-6">
            <div className="no-print w-full min-w-0 shrink-0 lg:w-[440px] xl:w-[520px]">
              <Editor resume={resume} update={update} callAi={callAi} />
              <p className="mt-6 text-center text-xs text-slate-400">
                Your resume is saved automatically in this browser.
              </p>
            </div>
            <div className="sticky top-16 hidden flex-1 lg:block">
              <div className="no-print mb-2 flex items-center justify-between text-sm text-slate-500">
                <span>Live preview (A4)</span>
                <label className="flex items-center gap-2">
                  Zoom
                  <input
                    type="range"
                    min={0.4}
                    max={1}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                  />
                  <span className="w-10 tabular-nums">{Math.round(zoom * 100)}%</span>
                </label>
              </div>
              <div
                className="resume-sheet-wrap origin-top overflow-hidden rounded-lg"
                style={{ ["--preview-zoom" as string]: zoom }}
              >
                <Preview resume={resume} />
              </div>
            </div>
          </div>
        )}
      </main>

      {modal === "notes" && (
        <Modal title="Generate a resume from notes" onClose={() => setModal("none")}>
          <p className="mb-3 text-sm text-slate-600">
            Describe your background the way you would tell a friend — jobs,
            dates, achievements, education, skills. AI turns it into a
            structured resume.
          </p>
          <TextArea
            rows={10}
            value={notes}
            onChange={setNotes}
            placeholder={`e.g. Backend engineer, 5 years. Worked at Stripe 2020-2024 on payments dashboard in Go and React, cut latency 40%. Before that junior dev at a startup. CS degree from UIUC 2020. Know Python, Go, k8s...`}
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setModal("none")}>Cancel</Button>
            <Button
              variant="primary"
              disabled={aiDisabled || !notes.trim()}
              onClick={runGenerate}
            >
              {aiBusy === "generate" ? <Spinner /> : "✨"} Generate resume
            </Button>
          </div>
        </Modal>
      )}

      {showTemplates && (
        <Modal title="Choose a template" onClose={() => setShowTemplates(false)}>
          <p className="mb-4 text-sm text-slate-600">
            10 professional templates — switch anytime, your content stays.
            Pair with the accent color for a personal touch.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {TEMPLATE_META.map((t) => {
              const active = resume.template === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    update((draft) => ({ ...draft, template: t.id as TemplateId }));
                    setShowTemplates(false);
                  }}
                  className={`group rounded-xl border p-2 text-left transition ${
                    active
                      ? "border-blue-500 ring-2 ring-blue-200"
                      : "border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <div className="mb-2 aspect-[3/4] w-full rounded-md border border-slate-100 bg-white p-1.5 shadow-sm">
                    <div className="h-1.5 w-3/4 rounded-sm bg-slate-800" />
                    <div className="mt-1 h-1 w-1/2 rounded-sm" style={{ backgroundColor: resume.accent }} />
                    <div className="mt-2 space-y-1">
                      <div className="h-0.5 w-full rounded-sm bg-slate-200" />
                      <div className="h-0.5 w-5/6 rounded-sm bg-slate-200" />
                      <div className="h-0.5 w-4/6 rounded-sm bg-slate-200" />
                      <div className="h-0.5 w-full rounded-sm bg-slate-200" />
                      <div className="h-0.5 w-3/6 rounded-sm bg-slate-200" />
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-slate-900">{t.name}</p>
                  <p className="text-[10px] leading-tight text-slate-500">{t.hint}</p>
                  {active && (
                    <p className="mt-0.5 text-[10px] font-bold text-blue-600">✓ Active</p>
                  )}
                </button>
              );
            })}
          </div>
        </Modal>
      )}

      {showUpgrade && (
        <UpgradeModal onClose={() => setShowUpgrade(false)} onUpgrade={upgrade} />
      )}

      {modal === "tailor" && (
        <Modal title="Tailor your resume to a job" onClose={() => setModal("none")}>
          <p className="mb-3 text-sm text-slate-600">
            Paste the full job description. AI rewrites your summary, bullets,
            and emphasis to match it — without inventing facts.
          </p>
          <TextArea
            rows={10}
            value={jobDescription}
            onChange={setJobDescription}
            placeholder="Paste the job posting here…"
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setModal("none")}>Cancel</Button>
            <Button
              variant="primary"
              disabled={aiDisabled || !jobDescription.trim()}
              onClick={runTailor}
            >
              {aiBusy === "tailor" ? <Spinner /> : "🎯"} Tailor resume
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

function notifyBrowser(title: string, body: string) {
  if (
    typeof window !== "undefined" &&
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    new Notification(title, { body });
  }
}
