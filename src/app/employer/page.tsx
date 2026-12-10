"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button, Field, TextArea, TextInput } from "@/components/ui";
import type { EmployerPosting, SubmissionRecord } from "@/lib/store";

type Mode = "loading" | "guest" | "employer";

interface EmployerInfo {
  email: string;
  company: string;
}

export default function EmployerPage() {
  const [mode, setMode] = useState<Mode>("loading");
  const [employer, setEmployer] = useState<EmployerInfo | null>(null);
  const [tab, setTab] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ email: "", password: "", company: "" });
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [postings, setPostings] = useState<EmployerPosting[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [openSubmission, setOpenSubmission] = useState<SubmissionRecord | null>(null);
  const [jobForm, setJobForm] = useState({
    title: "",
    location: "",
    kind: "job",
    description: "",
  });
  const [postError, setPostError] = useState<string | null>(null);
  const [postBusy, setPostBusy] = useState(false);

  const loadPostings = useCallback(async () => {
    const res = await fetch("/api/employer/postings");
    if (res.ok) {
      const data = (await res.json()) as { postings?: EmployerPosting[] };
      setPostings(data.postings ?? []);
    }
    const subs = await fetch("/api/employer/applications");
    if (subs.ok) {
      const data = (await subs.json()) as { submissions?: SubmissionRecord[] };
      setSubmissions(data.submissions ?? []);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/auth/me");
      const data = (await res.json()) as { employer: EmployerInfo | null };
      if (data.employer) {
        setEmployer(data.employer);
        setMode("employer");
        await loadPostings();
      } else {
        setMode("guest");
      }
    })();
  }, [loadPostings]);

  async function submitAuth() {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await fetch(`/api/auth/${tab}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as EmployerInfo & { error?: string };
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setEmployer({ email: data.email, company: data.company });
      setMode("employer");
      await loadPostings();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setEmployer(null);
    setPostings([]);
    setMode("guest");
    setForm({ email: "", password: "", company: "" });
  }

  async function postJob() {
    setPostBusy(true);
    setPostError(null);
    try {
      const res = await fetch("/api/employer/postings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jobForm),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setJobForm({ title: "", location: "", kind: "job", description: "" });
      await loadPostings();
    } catch (err) {
      setPostError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPostBusy(false);
    }
  }

  async function removePosting(id: string) {
    await fetch("/api/employer/postings/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await loadPostings();
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <Link href="/" className="text-base font-bold text-slate-900">
            Resume<span className="text-blue-600">AI</span> Builder
          </Link>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
            Employer portal
          </span>
          <div className="ml-auto">
            {employer && <Button onClick={logout}>Log out</Button>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {mode === "loading" && (
          <p className="py-20 text-center text-sm text-slate-400">Loading…</p>
        )}

        {mode === "guest" && (
          <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-lg font-bold text-slate-900">
              {tab === "login" ? "Employer log in" : "Create employer account"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Post jobs and internships — they go straight into the job search
              and the matching agent of every suitable candidate.
            </p>
            <div className="mt-4 flex rounded-lg bg-slate-100 p-0.5">
              {(["login", "register"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    tab === t
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {t === "login" ? "Log in" : "Sign up"}
                </button>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              {tab === "register" && (
                <Field label="Company name">
                  <TextInput
                    value={form.company}
                    onChange={(v) => setForm({ ...form, company: v })}
                    placeholder="Acme Inc."
                  />
                </Field>
              )}
              <Field label="Work email">
                <TextInput
                  type="email"
                  value={form.email}
                  onChange={(v) => setForm({ ...form, email: v })}
                  placeholder="you@company.com"
                />
              </Field>
              <Field label="Password">
                <TextInput
                  type="password"
                  value={form.password}
                  onChange={(v) => setForm({ ...form, password: v })}
                  placeholder="At least 8 characters"
                />
              </Field>
              {authError && (
                <p className="text-sm text-red-600">{authError}</p>
              )}
              <Button
                variant="primary"
                onClick={submitAuth}
                disabled={authBusy || !form.email || !form.password}
              >
                {authBusy
                  ? "…"
                  : tab === "login"
                    ? "Log in"
                    : "Create account"}
              </Button>
            </div>
          </div>
        )}

        {mode === "employer" && employer && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h1 className="text-lg font-bold text-slate-900">
                {employer.company}
              </h1>
              <p className="text-sm text-slate-500">{employer.email}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
                Post a job or internship
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Job title">
                  <TextInput
                    value={jobForm.title}
                    onChange={(v) => setJobForm({ ...jobForm, title: v })}
                    placeholder="Frontend Engineer Intern"
                  />
                </Field>
                <Field label="Location">
                  <TextInput
                    value={jobForm.location}
                    onChange={(v) => setJobForm({ ...jobForm, location: v })}
                    placeholder="Cairo / Remote"
                  />
                </Field>
                <Field label="Type">
                  <select
                    value={jobForm.kind}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, kind: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="job">Full-time job</option>
                    <option value="internship">Internship</option>
                  </select>
                </Field>
              </div>
              <Field label="Description" className="mt-2">
                <TextArea
                  rows={6}
                  value={jobForm.description}
                  onChange={(v) => setJobForm({ ...jobForm, description: v })}
                  placeholder="Responsibilities, requirements, what you offer… (the AI matching agent reads this to find suitable candidates)"
                />
              </Field>
              {postError && <p className="mt-2 text-sm text-red-600">{postError}</p>}
              <div className="mt-3 flex justify-end">
                <Button
                  variant="primary"
                  onClick={postJob}
                  disabled={postBusy || !jobForm.title.trim() || !jobForm.description.trim()}
                >
                  {postBusy ? "Publishing…" : "📢 Publish"}
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
                Your postings ({postings.length})
              </h2>
              {postings.length === 0 && (
                <p className="text-sm text-slate-400">
                  Nothing published yet. Your postings appear instantly in the
                  candidates&apos; job search and in their matching agent.
                </p>
              )}
              <div className="space-y-2">
                {postings.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">
                        {p.kind === "internship" ? "🎓 " : "💼 "}
                        {p.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        {p.location || "—"} · {p.createdAt.slice(0, 10)}
                      </p>
                    </div>
                    <Button variant="danger" onClick={() => removePosting(p.id)}>
                      Delete
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
                Applications received ({submissions.length})
              </h2>
              {submissions.length === 0 && (
                <p className="text-sm text-slate-400">
                  No applications yet. When a candidate confirms an opportunity
                  and the applier agent submits their package, it lands here.
                </p>
              )}
              <div className="space-y-2">
                {submissions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg border border-slate-200 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900">
                        {s.candidateName}
                      </p>
                      <span className="text-sm text-slate-500">
                        for {s.title}
                      </span>
                      <span className="ml-auto text-xs text-slate-400">
                        {new Date(s.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {s.candidateEmail || "no email provided"}
                    </p>
                    <Button onClick={() => setOpenSubmission(s)}>
                      View application
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {openSubmission && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setOpenSubmission(null)}
          >
            <div
              className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">
                  {openSubmission.candidateName} — {openSubmission.title}
                </h2>
                <Button variant="ghost" onClick={() => setOpenSubmission(null)}>
                  ✕
                </Button>
              </div>
              <section className="mb-4">
                <h3 className="mb-1.5 text-sm font-bold uppercase tracking-wide text-slate-800">
                  Contact
                </h3>
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                  {openSubmission.candidateEmail || "—"}
                </p>
              </section>
              <section className="mb-4">
                <h3 className="mb-1.5 text-sm font-bold uppercase tracking-wide text-slate-800">
                  Application answers
                </h3>
                <dl className="divide-y divide-slate-100 rounded-lg bg-slate-50 px-3 text-sm">
                  {openSubmission.answers.map((a) => (
                    <div key={a.question} className="flex gap-3 py-1.5">
                      <dt className="w-44 shrink-0 text-slate-500">{a.question}</dt>
                      <dd className="text-slate-800">{a.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section>
                <h3 className="mb-1.5 text-sm font-bold uppercase tracking-wide text-slate-800">
                  {openSubmission.kind === "scholarship" ? "Motivation letter" : "Cover letter"}
                </h3>
                <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
                  {openSubmission.coverLetter}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
