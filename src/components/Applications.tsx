"use client";

import { useState } from "react";
import type { Application } from "@/lib/types";
import { Button, Modal } from "./ui";
import Preview from "./Preview";

interface ApplicationsProps {
  applications: Application[];
  onDelete: (id: string) => void;
  onLoadIntoBuilder: (app: Application) => void;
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
}: ApplicationsProps) {
  const [openApp, setOpenApp] = useState<Application | null>(null);

  if (applications.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm text-slate-500">
          No applications yet. Search jobs (or paste a posting), select them,
          and the agent will generate a tailored resume, cover letter, and
          match score for each.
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
                Apply ↗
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
    </div>
  );
}
