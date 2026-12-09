"use client";

import { useCallback, useEffect, useState } from "react";
import Editor from "@/components/Editor";
import Preview from "@/components/Preview";
import { Button, Modal, TextArea } from "@/components/ui";
import { EMPTY_RESUME, SAMPLE_RESUME } from "@/lib/sample";
import type { AiRequestBody, Resume, TemplateId } from "@/lib/types";

const STORAGE_KEY = "resume-ai-builder:v1";

export default function Home() {
  const [resume, setResume] = useState<Resume>(SAMPLE_RESUME);
  const [hydrated, setHydrated] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [modal, setModal] = useState<"none" | "notes" | "tailor">("none");
  const [notes, setNotes] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [zoom, setZoom] = useState(0.7);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is browser-only, so it cannot be read during render
        setResume(JSON.parse(saved) as Resume);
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

  async function runGenerate() {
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

  const aiDisabled = aiBusy !== null;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5">
          <h1 className="mr-2 text-base font-bold text-slate-900">
            Resume<span className="text-blue-600">AI</span> Builder
          </h1>
          <Button
            variant="primary"
            onClick={() => setModal("notes")}
            disabled={aiDisabled}
            title="Describe your background in rough notes and let AI draft a full resume"
          >
            {aiBusy === "generate" ? <Spinner /> : "✨"} Generate from notes
          </Button>
          <Button
            variant="primary"
            onClick={() => setModal("tailor")}
            disabled={aiDisabled}
            title="Paste a job description and let AI tailor your resume to it"
          >
            {aiBusy === "tailor" ? <Spinner /> : "🎯"} Tailor to job
          </Button>
          <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" />
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            Template
            <select
              value={resume.template}
              onChange={(e) =>
                update((draft) => ({
                  ...draft,
                  template: e.target.value as TemplateId,
                }))
              }
              className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            >
              <option value="modern">Modern</option>
              <option value="classic">Classic</option>
            </select>
          </label>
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
            <Button onClick={() => setResume(SAMPLE_RESUME)}>Sample</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (confirm("Clear the resume and start from scratch?")) {
                  setResume({ ...EMPTY_RESUME, template: resume.template, accent: resume.accent });
                }
              }}
            >
              Clear
            </Button>
            <Button variant="primary" onClick={() => window.print()}>
              ⬇ Download PDF
            </Button>
          </div>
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

      <main className="mx-auto flex max-w-7xl items-start gap-6 px-4 py-6">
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
