"use client";

import type { Preferences } from "@/lib/matcher";
import { MAX_PER_CYCLE } from "@/lib/matcher";
import { Button, Field, TextInput } from "./ui";

interface AutopilotProps {
  running: boolean;
  prefs: Preferences;
  log: string[];
  onPrefsChange: (prefs: Preferences) => void;
  onToggle: () => void;
  onRunOnce: () => void;
  busy: boolean;
}

export default function Autopilot({
  running,
  prefs,
  log,
  onPrefsChange,
  onToggle,
  onRunOnce,
  busy,
}: AutopilotProps) {
  return (
    <div className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
          🤖 Auto-pilot agent
        </h3>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            running
              ? "bg-emerald-100 text-emerald-700"
              : "bg-slate-200 text-slate-600"
          }`}
        >
          {running ? "running" : "stopped"}
        </span>
        <div className="ml-auto flex gap-2">
          <Button onClick={onRunOnce} disabled={busy}>
            Run one cycle now
          </Button>
          <Button
            variant={running ? "danger" : "primary"}
            onClick={onToggle}
            disabled={busy && !running}
          >
            {running ? "■ Stop" : "▶ Start watching"}
          </Button>
        </div>
      </div>
      <p className="mt-1.5 text-xs text-slate-500">
        Every cycle, the agent searches 5 job boards for free, pre-filters
        postings with a zero-cost keyword matcher, and spends AI credits only
        on the top matches — generating tailored resume + cover letter packages
        ready for one-click submission.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Field label="Search query">
          <TextInput
            value={prefs.query}
            onChange={(v) => onPrefsChange({ ...prefs, query: v })}
            placeholder="e.g. react developer"
          />
        </Field>
        <Field label="Check every (minutes)">
          <select
            value={prefs.intervalMinutes}
            onChange={(e) =>
              onPrefsChange({ ...prefs, intervalMinutes: Number(e.target.value) })
            }
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            {[5, 15, 30, 60].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </Field>
        <Field label="Track companies (ATS)">
          <TextInput
            value={(prefs.companies ?? []).join(", ")}
            onChange={(v) =>
              onPrefsChange({
                ...prefs,
                companies: v
                  .split(",")
                  .map((c) => c.trim())
                  .filter(Boolean),
              })
            }
            placeholder="stripe, openai"
          />
        </Field>
        <Field label={`Match threshold: ${prefs.minScore}%`}>
          <input
            type="range"
            min={30}
            max={95}
            step={5}
            value={prefs.minScore}
            onChange={(e) =>
              onPrefsChange({ ...prefs, minScore: Number(e.target.value) })
            }
            className="mt-2 w-full accent-blue-600"
          />
        </Field>
        <Field label={`Max AI packages per cycle (1–${MAX_PER_CYCLE})`}>
          <select
            value={prefs.maxPerCycle}
            onChange={(e) =>
              onPrefsChange({ ...prefs, maxPerCycle: Number(e.target.value) })
            }
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            {Array.from({ length: MAX_PER_CYCLE }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {log.length > 0 && (
        <div className="mt-3 max-h-40 overflow-y-auto rounded-lg bg-slate-900 p-3 font-mono text-xs leading-relaxed text-emerald-300">
          {log.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}
    </div>
  );
}
