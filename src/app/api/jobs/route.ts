import { NextResponse } from "next/server";
import type { Job } from "@/lib/types";

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category: string;
  publication_date: string;
  candidate_required_location: string;
  description: string;
  tags: string[];
}

interface RemotiveResponse {
  jobs?: RemotiveJob[];
}

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags: string[];
  job_types: string[];
  location: string;
  created_at: number;
}

interface ArbeitnowResponse {
  data?: ArbeitnowJob[];
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesQuery(job: Job, q: string): boolean {
  if (!q) return true;
  const haystack = [
    job.title,
    job.company,
    job.location,
    job.tags.join(" "),
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((term) => haystack.includes(term));
}

async function fetchRemotive(q: string): Promise<Job[]> {
  const url = new URL("https://remotive.com/api/remote-jobs");
  if (q) url.searchParams.set("search", q);
  url.searchParams.set("limit", "20");
  const res = await fetch(url, {
    headers: { "User-Agent": "resume-ai-builder/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Remotive responded ${res.status}`);
  const data = (await res.json()) as RemotiveResponse;
  return (data.jobs ?? []).map((j) => ({
    id: `remotive-${j.id}`,
    source: "Remotive",
    title: j.title ?? "",
    company: j.company_name ?? "",
    location: j.candidate_required_location || "Remote",
    url: j.url ?? "",
    description: stripHtml(j.description ?? "").slice(0, 6000),
    postedAt: (j.publication_date ?? "").slice(0, 10),
    tags: (j.tags ?? []).slice(0, 8),
  }));
}

async function fetchArbeitnow(q: string): Promise<Job[]> {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api", {
    headers: { "User-Agent": "resume-ai-builder/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Arbeitnow responded ${res.status}`);
  const data = (await res.json()) as ArbeitnowResponse;
  const jobs: Job[] = (data.data ?? []).map((j) => ({
    id: `arbeitnow-${j.slug}`,
    source: "Arbeitnow",
    title: j.title ?? "",
    company: j.company_name ?? "",
    location: j.remote ? "Remote" : j.location || "",
    url: j.url ?? "",
    description: stripHtml(j.description ?? "").slice(0, 6000),
    postedAt: j.created_at
      ? new Date(j.created_at * 1000).toISOString().slice(0, 10)
      : "",
    tags: [...(j.tags ?? []), ...(j.job_types ?? [])].slice(0, 8),
  }));
  return jobs.filter((job) => matchesQuery(job, q));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 100);

  const settled = await Promise.allSettled([
    fetchRemotive(q),
    fetchArbeitnow(q),
  ]);

  const errors = settled
    .filter((s): s is PromiseRejectedResult => s.status === "rejected")
    .map((s) => (s.reason instanceof Error ? s.reason.message : String(s.reason)));

  const seen = new Set<string>();
  const jobs: Job[] = [];
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const job of result.value) {
      if (!job.title || !job.url) continue;
      const dedupe = `${job.title}|${job.company}`.toLowerCase();
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      jobs.push(job);
    }
  }

  return NextResponse.json({ jobs: jobs.slice(0, 30), errors });
}
