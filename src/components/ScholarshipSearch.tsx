"use client";

import { useState } from "react";
import type { Scholarship } from "@/lib/types";
import { loadUserConnectors } from "@/lib/connectors";
import { Button, Field, Modal, TextArea, TextInput } from "./ui";
import ConnectorsModal from "./ConnectorsModal";

interface ScholarshipSearchProps {
  busy: boolean;
  onRun: (scholarships: Scholarship[]) => void;
}

function ScholarshipCard({
  scholarship,
  selected,
  onToggle,
}: {
  scholarship: Scholarship;
  selected: boolean;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={`rounded-lg border p-3 transition ${
        selected
          ? "border-violet-400 bg-violet-50/60"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="mt-1 h-4 w-4 shrink-0 accent-violet-600"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{scholarship.title}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="rounded bg-slate-100 px-1.5 py-0.5">
              {scholarship.source}
            </span>
            {scholarship.deadline && (
              <span className="font-medium text-red-500">
                ⏰ deadline {scholarship.deadline}
              </span>
            )}
            {scholarship.funding && (
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-700">
                {scholarship.funding}
              </span>
            )}
            {scholarship.postedAt && <span>posted {scholarship.postedAt}</span>}
          </div>
          {open && (
            <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
              {scholarship.description.slice(0, 4000)}
            </p>
          )}
          <div className="mt-2 flex gap-2">
            <Button variant="ghost" onClick={() => setOpen(!open)}>
              {open ? "Hide details" : "Details"}
            </Button>
            {scholarship.url && (
              <a
                href={scholarship.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-md px-3 py-1.5 text-sm font-medium text-violet-600 hover:bg-violet-50"
              >
                View scholarship ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ScholarshipSearch({
  busy,
  onRun,
}: ScholarshipSearchProps) {
  const [query, setQuery] = useState("");
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [manualOpen, setManualOpen] = useState(false);
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const [manual, setManual] = useState({ title: "", provider: "", description: "", url: "" });

  async function search() {
    setSearching(true);
    setErrors([]);
    try {
      const res = await fetch("/api/scholarships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: query,
          connectors: loadUserConnectors(),
        }),
      });
      const data = (await res.json()) as {
        scholarships?: Scholarship[];
        errors?: string[];
      };
      setScholarships(data.scholarships ?? []);
      setErrors(data.errors ?? []);
      setSelected(new Set());
      setSearched(true);
    } catch {
      setErrors(["Could not reach the scholarship search service."]);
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

  const selectedScholarships = scholarships.filter((s) => selected.has(s.id));

  function addManualScholarship() {
    if (!manual.title.trim() || !manual.description.trim()) return;
    const scholarship: Scholarship = {
      id: `manual-sch-${Date.now()}`,
      source: "Pasted",
      title: manual.title.trim(),
      provider: manual.provider.trim(),
      deadline: "",
      funding: "",
      url: manual.url.trim(),
      description: manual.description.trim(),
      postedAt: new Date().toISOString().slice(0, 10),
    };
    onRun([scholarship]);
    setManual({ title: "", provider: "", description: "", url: "" });
    setManualOpen(false);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Search scholarships" className="min-w-0 flex-1">
            <TextInput
              value={query}
              onChange={setQuery}
              placeholder="e.g. masters computer science fully funded"
            />
          </Field>
          <Button
            variant="primary"
            onClick={search}
            disabled={searching || busy}
          >
            {searching ? "Searching…" : "Search"}
          </Button>
          <Button onClick={() => setManualOpen(!manualOpen)}>
            Paste a scholarship
          </Button>
          <Button onClick={() => setConnectorsOpen(!connectorsOpen)} title="Your own API connectors">
            🔑 Connectors
          </Button>
        </div>
        {connectorsOpen && (
          <Modal title="Your connectors" onClose={() => setConnectorsOpen(false)}>
            <ConnectorsModal onClose={() => setConnectorsOpen(false)} />
          </Modal>
        )}
        <p className="mt-2 text-xs text-slate-400">
          Aggregated from open scholarship portals (OpportunitiesForAfricans,
          AfterSchoolAfrica, OpportunitiesCorners, ScholarshipsCorner). Found
          one elsewhere? Use “Paste a scholarship”.
        </p>
        {errors.length > 0 && (
          <p className="mt-2 text-xs text-amber-600">
            Some sources failed: {errors.join("; ")}
          </p>
        )}
      </div>

      {manualOpen && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
            Paste a scholarship
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Scholarship title">
              <TextInput
                value={manual.title}
                onChange={(v) => setManual({ ...manual, title: v })}
                placeholder="Chevening Scholarship 2027"
              />
            </Field>
            <Field label="Provider (optional)">
              <TextInput
                value={manual.provider}
                onChange={(v) => setManual({ ...manual, provider: v })}
                placeholder="UK Government / FCDO"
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
          <Field label="Full scholarship details" className="mt-2">
            <TextArea
              rows={8}
              value={manual.description}
              onChange={(v) => setManual({ ...manual, description: v })}
              placeholder="Paste the full scholarship page text (eligibility, funding, deadlines)…"
            />
          </Field>
          <div className="mt-3 flex justify-end">
            <Button
              variant="primary"
              disabled={
                busy || !manual.title.trim() || !manual.description.trim()
              }
              onClick={addManualScholarship}
            >
              ✨ Generate application file
            </Button>
          </div>
        </div>
      )}

      {searched && scholarships.length === 0 && !searching && (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          No scholarships found. Try a different search term.
        </p>
      )}

      <div className="space-y-2">
        {scholarships.map((s) => (
          <ScholarshipCard
            key={s.id}
            scholarship={s}
            selected={selected.has(s.id)}
            onToggle={() => toggle(s.id)}
          />
        ))}
      </div>

      {selectedScholarships.length > 0 && (
        <div className="sticky bottom-4 rounded-xl border border-violet-200 bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-600">
              {selectedScholarships.length} scholarship
              {selectedScholarships.length > 1 ? "s" : ""} selected (max 5 per
              run)
            </span>
            <Button
              variant="primary"
              disabled={busy || selectedScholarships.length === 0}
              onClick={() => onRun(selectedScholarships)}
            >
              ✨ Prepare application files
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
