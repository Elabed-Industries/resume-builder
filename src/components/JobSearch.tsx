"use client";

import { useState } from "react";
import type { Job } from "@/lib/types";
import { hasAdzuna, loadUserConnectors } from "@/lib/connectors";
import { Button, Field, Modal, TextArea, TextInput } from "./ui";
import ConnectorsModal from "./ConnectorsModal";

interface JobSearchProps {
  busy: boolean;
  onRun: (jobs: Job[]) => void;
}

function JobCard({
  job,
  selected,
  onToggle,
}: {
  job: Job;
  selected: boolean;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={`rounded-lg border p-3 transition ${
        selected ? "border-blue-400 bg-blue-50/60" : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <p className="font-semibold text-slate-900">{job.title}</p>
            <span className="text-sm text-slate-500">
              {job.company}
              {job.location ? ` · ${job.location}` : ""}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="rounded bg-slate-100 px-1.5 py-0.5">{job.source}</span>
            {job.postedAt && <span>posted {job.postedAt}</span>}
            {job.tags.slice(0, 4).map((tag) => (
              <span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5">
                {tag}
              </span>
            ))}
          </div>
          {open && (
            <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
              {job.description.slice(0, 4000) || "No description available."}
            </p>
          )}
          <div className="mt-2 flex gap-2">
            <Button variant="ghost" onClick={() => setOpen(!open)}>
              {open ? "Hide details" : "Details"}
            </Button>
            {job.url && (
              <a
                href={job.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-md px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50"
              >
                View posting ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function JobSearch({ busy, onRun }: JobSearchProps) {
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState("");
  const [jobType, setJobType] = useState<"all" | "jobs" | "internships">("all");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [manualOpen, setManualOpen] = useState(false);
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const [manual, setManual] = useState({
    title: "",
    company: "",
    description: "",
    url: "",
  });

  async function search() {
    setSearching(true);
    setErrors([]);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: query,
          connectors: loadUserConnectors(),
          companies: companies
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean),
        }),
      });
      const data = (await res.json()) as { jobs?: Job[]; errors?: string[] };
      setJobs(data.jobs ?? []);
      setErrors(data.errors ?? []);
      setSelected(new Set());
      setSearched(true);
    } catch {
      setErrors(["Could not reach the job search service."]);
      setSearched(true);
    } finally {
      setSearching(false);
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const isInternship = (job: Job) =>
    job.title.toLowerCase().includes("intern") ||
    job.tags.some((t) => t.toLowerCase().includes("intern"));

  const filteredJobs =
    jobType === "internships"
      ? jobs.filter(isInternship)
      : jobType === "jobs"
        ? jobs.filter((j) => !isInternship(j))
        : jobs;

  const selectedJobs = filteredJobs.filter((j) => selected.has(j.id));

  function addManualJob() {
    if (!manual.title.trim() || !manual.description.trim()) return;
    const job: Job = {
      id: `manual-${Date.now()}`,
      source: "Pasted",
      title: manual.title.trim(),
      company: manual.company.trim(),
      location: "",
      url: manual.url.trim(),
      description: manual.description.trim(),
      postedAt: new Date().toISOString().slice(0, 10),
      tags: [],
    };
    onRun([job]);
    setManual({ title: "", company: "", description: "", url: "" });
    setManualOpen(false);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Search jobs" className="min-w-0 flex-1">
            <TextInput
              value={query}
              onChange={setQuery}
              placeholder="e.g. frontend engineer react"
            />
          </Field>
          <Field label="Track companies (ATS)" className="min-w-0 flex-1">
            <TextInput
              value={companies}
              onChange={setCompanies}
              placeholder="stripe, openai, notion"
            />
          </Field>
          <Field label="Type">
            <select
              value={jobType}
              onChange={(e) =>
                setJobType(e.target.value as "all" | "jobs" | "internships")
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="all">All</option>
              <option value="jobs">Jobs</option>
              <option value="internships">Internships</option>
            </select>
          </Field>
          <Button
            variant="primary"
            onClick={search}
            disabled={searching || busy}
          >
            {searching ? "Searching…" : "Search"}
          </Button>
          <Button onClick={() => setManualOpen(!manualOpen)}>
            Paste a job
          </Button>
          <Button
            onClick={() => setConnectorsOpen(!connectorsOpen)}
            title="Your own API connectors"
          >
            🔑 Connectors{hasAdzuna(loadUserConnectors()) ? " ✓" : ""}
          </Button>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Aggregated from open job boards (Remotive, Arbeitnow). Track specific
          companies by their ATS slug (Greenhouse, Lever, Ashby). Found a job on
          LinkedIn or elsewhere? Use “Paste a job” to run the agent on it.
        </p>
        {connectorsOpen && (
          <Modal title="Your connectors" onClose={() => setConnectorsOpen(false)}>
            <ConnectorsModal onClose={() => setConnectorsOpen(false)} />
          </Modal>
        )}
        {errors.length > 0 && (
          <p className="mt-2 text-xs text-amber-600">
            Some sources failed: {errors.join("; ")}
          </p>
        )}
      </div>

      {manualOpen && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
            Paste a job posting
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Job title">
              <TextInput
                value={manual.title}
                onChange={(v) => setManual({ ...manual, title: v })}
                placeholder="Senior Backend Engineer"
              />
            </Field>
            <Field label="Company">
              <TextInput
                value={manual.company}
                onChange={(v) => setManual({ ...manual, company: v })}
                placeholder="Acme Inc."
              />
            </Field>
          </div>
          <Field label="Link (optional)" className="mt-2">
            <TextInput
              value={manual.url}
              onChange={(v) => setManual({ ...manual, url: v })}
              placeholder="https://…"
            />
          </Field>
          <Field label="Full job description" className="mt-2">
            <TextArea
              rows={8}
              value={manual.description}
              onChange={(v) => setManual({ ...manual, description: v })}
              placeholder="Paste the full job posting text here…"
            />
          </Field>
          <div className="mt-3 flex justify-end">
            <Button
              variant="primary"
              disabled={
                busy || !manual.title.trim() || !manual.description.trim()
              }
              onClick={addManualJob}
            >
              ✨ Generate application package
            </Button>
          </div>
        </div>
      )}

      {searched && filteredJobs.length === 0 && !searching && (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          No {jobType === "all" ? "" : jobType} found. Try a different search
          term or type filter.
        </p>
      )}

      <div className="space-y-2">
        {filteredJobs.map((job) => (
          <JobCard
            key={job.id}
            job={job}
            selected={selected.has(job.id)}
            onToggle={() => toggle(job.id)}
          />
        ))}
      </div>

      {selectedJobs.length > 0 && (
        <div className="sticky bottom-4 rounded-xl border border-blue-200 bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-600">
              {selectedJobs.length} job
              {selectedJobs.length > 1 ? "s" : ""} selected (max 5 per run)
            </span>
            <Button
              variant="primary"
              disabled={busy || selectedJobs.length === 0}
              onClick={() => onRun(selectedJobs)}
            >
              ✨ Generate applications
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
