"use client";

import { useState } from "react";
import type { Application, ApplyResponse } from "@/lib/types";
import { Button, Modal } from "./ui";
import Preview from "./Preview";

interface ApplicationsProps {
  applications: Application[];
  onDelete: (id: string) => void;
  onLoadIntoBuilder: (app: Application) => void;
  onApplied: (id: string) => void;
}

function MatchBadge({ score }: { score: number | null }) {
  if (score === null) return null;
  const color =
    score >= 75
      ? "bg-emerald-100 text-emerald-700"
      : score >= 50
        ? "bg-amber-100 text-amber-700"
        : "bg-red-100 text-red-700";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${color}`}>
      {score}% match
    </span>
  );
}

export default function Applications({
  applications,
  onDelete,
  onLoadIntoBuilder,
  onApplied,
}: ApplicationsProps) {
  const [openApp, setOpenApp] = useState<Application | null>(null);
  const [applyApp, setApplyApp] = useState<Application | null>(null);
  const [confirmations, setConfirmations] = useState({
    reviewed: false,
    suitable: false,
    accurate: false,
  });
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applyResult, setApplyResult] = useState<ApplyResponse | null>(null);
  const [copied, setCopied] = useState(false);

  function openApplier(app: Application) {
    setApplyApp(app);
    setConfirmations({ reviewed: false, suitable: false, accurate: false });
    setApplyError(null);
    setApplyResult(null);
    setCopied(false);
  }

  async function runApplier() {
    if (!applyApp) return;
    setApplyBusy(true);
    setApplyError(null);
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ application: applyApp, confirmations }),
      });
      const data = (await res.json()) as ApplyResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      setApplyResult(data);
      onApplied(applyApp.id);
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : "Applier agent failed.");
    } finally {
      setApplyBusy(false);
    }
  }

  const allConfirmed =
    confirmations.reviewed && confirmations.suitable && confirmations.accurate;

  if (applications.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm text-slate-500">
          No applications yet. Search jobs (or paste a posting), select them,
          and the agent will generate a tailored resume, cover letter, and
          match score for each. Then confirm a package and the applier agent
          submits it.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {applications.map((app) => (
        <div
          key={app.id}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">
              {app.kind === "scholarship" ? "🎓 " : "💼 "}
              {app.title}
            </p>
            <span className="text-sm text-slate-500">
              {app.company}
              {app.source ? ` · via ${app.source}` : ""}
            </span>
            {app.applied && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                ✓ Applied
                {app.appliedAt
                  ? ` · ${new Date(app.appliedAt).toLocaleDateString()}`
                  : ""}
              </span>
            )}
            {app.deadline && (
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-600">
                ⏰ {app.deadline}
              </span>
            )}
            <MatchBadge score={app.matchScore} />
            <span className="ml-auto text-xs text-slate-400">
              {new Date(app.createdAt).toLocaleString()}
            </span>
          </div>
          {app.keywords.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {app.keywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}
          <p className="mt-2 line-clamp-2 text-sm text-slate-600">
            {app.coverLetter}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setOpenApp(app)}>
              Review package
            </Button>
            {app.applied ? (
              <Button onClick={() => openApplier(app)}>View submission</Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => openApplier(app)}
                title="Confirm this opportunity fits your profile, then the applier agent submits it"
              >
                🤖 Apply via agent
              </Button>
            )}
            <Button onClick={() => onLoadIntoBuilder(app)}>
              Load resume into builder
            </Button>
            {app.url && (
              <a
                href={app.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
              >
                Posting ↗
              </a>
            )}
            <Button variant="danger" onClick={() => onDelete(app.id)}>
              Delete
            </Button>
          </div>
        </div>
      ))}

      {openApp && (
        <Modal
          title={`${openApp.title} — ${openApp.company}`}
          onClose={() => setOpenApp(null)}
        >
          <div className="space-y-4">
            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                  {openApp.kind === "scholarship"
                    ? "Motivation letter"
                    : "Cover letter"}
                </h3>
                <Button
                  onClick={() =>
                    navigator.clipboard.writeText(openApp.coverLetter)
                  }
                >
                  Copy
                </Button>
              </div>
              <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
                {openApp.coverLetter}
              </div>
            </section>
            {openApp.documents && openApp.documents.length > 0 && (
              <section>
                <h3 className="mb-1.5 text-sm font-bold uppercase tracking-wide text-slate-800">
                  Required documents checklist
                </h3>
                <ul className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  {openApp.documents.map((doc) => (
                    <li key={doc} className="flex items-center gap-2">
                      <input type="checkbox" className="h-4 w-4 accent-violet-600" />
                      {doc}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h3 className="mb-1.5 text-sm font-bold uppercase tracking-wide text-slate-800">
                Tailored {openApp.kind === "scholarship" ? "academic CV" : "resume"} preview
              </h3>
              <div className="resume-sheet-wrap max-h-[60vh] overflow-y-auto rounded-lg border border-slate-200">
                <Preview resume={openApp.resume} />
              </div>
            </section>
          </div>
        </Modal>
      )}

      {applyApp && (
        <Modal
          title={`Applier agent — ${applyApp.title}`}
          onClose={() => setApplyApp(null)}
        >
          {applyResult ? (
            <div className="space-y-4">
              {applyResult.mode === "platform" ? (
                <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
                  <p className="font-semibold">✓ Application submitted</p>
                  <p className="mt-1">
                    The applier agent delivered your package straight to{" "}
                    {applyApp.company}&apos;s employer dashboard. You can track
                    it under Applications as “Applied”.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg bg-orange-50 p-4 text-sm text-orange-800">
                  <p className="font-semibold">Submission pack ready</p>
                  <p className="mt-1">
                    This posting is outside the platform, so the agent prepared
                    everything: the email draft below and auto-filled answers
                    for the application form. Send the email with one click.
                  </p>
                  {applyResult.mailto && (
                    <a
                      href={applyResult.mailto}
                      className="mt-3 inline-flex items-center rounded-lg bg-gradient-to-br from-orange-500 to-red-500 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:opacity-90"
                    >
                      ✉️ Open in email app
                    </a>
                  )}
                </div>
              )}
              <section>
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                    Email draft
                  </h3>
                  <Button
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${applyResult.email.subject}\n\n${applyResult.email.body}`
                      );
                      setCopied(true);
                    }}
                  >
                    {copied ? "Copied ✓" : "Copy"}
                  </Button>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 text-sm">
                  <p className="font-medium text-slate-800">
                    {applyResult.email.subject}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-700">
                    {applyResult.email.body}
                  </p>
                </div>
              </section>
              <section>
                <h3 className="mb-1.5 text-sm font-bold uppercase tracking-wide text-slate-800">
                  Auto-filled application answers
                </h3>
                <dl className="divide-y divide-slate-100 rounded-lg bg-slate-50 px-3 text-sm">
                  {applyResult.answers.map((a) => (
                    <div key={a.question} className="flex gap-3 py-1.5">
                      <dt className="w-44 shrink-0 text-slate-500">{a.question}</dt>
                      <dd className="text-slate-800">{a.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                The applier agent submits with your identity — so it only runs
                after you confirm. It will fill the application from your
                tailored resume{applyApp.kind === "scholarship" ? " (academic CV + motivation letter)" : " (resume + cover letter)"}.
              </p>
              <div
                className={`rounded-lg p-3 text-sm ${
                  applyApp.postingId && applyApp.contactEmail
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-slate-50 text-slate-700"
                }`}
              >
                {applyApp.postingId && applyApp.contactEmail ? (
                  <>
                    <strong>Direct submission:</strong> this posting is from an
                    employer on the platform — your package goes straight to
                    their dashboard, instantly.
                  </>
                ) : (
                  <>
                    <strong>External posting:</strong> the agent prepares a
                    ready-to-send email (subject + body + your details) and
                    auto-filled form answers. You press send.
                  </>
                )}
              </div>
              <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-800">
                  Confirm before applying
                </p>
                {(
                  [
                    ["reviewed", "I reviewed the full package (resume + letter)"],
                    ["suitable", "This opportunity suits my profile and goals"],
                    ["accurate", "Everything in it is accurate and true"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2.5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-orange-600"
                      checked={confirmations[key]}
                      onChange={(e) =>
                        setConfirmations((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }))
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
              {applyError && (
                <p className="text-sm text-red-600">{applyError}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button onClick={() => setApplyApp(null)}>Cancel</Button>
                <Button
                  variant="primary"
                  disabled={!allConfirmed || applyBusy}
                  onClick={runApplier}
                >
                  {applyBusy ? "Submitting…" : "🤖 Confirm & submit"}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
