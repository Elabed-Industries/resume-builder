import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { FormAnswer } from "@/lib/types";

export interface Employer {
  email: string;
  passwordHash: string;
  company: string;
  createdAt: string;
}

export interface EmployerPosting {
  id: string;
  employerEmail: string;
  company: string;
  title: string;
  description: string;
  location: string;
  kind: "job" | "internship";
  createdAt: string;
}

const DATA_DIR = path.join(process.cwd(), "data");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(path.join(DATA_DIR, file), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(
    path.join(DATA_DIR, file),
    JSON.stringify(value, null, 2),
    "utf8"
  );
}

export async function findEmployer(
  email: string
): Promise<Employer | undefined> {
  const employers = await readJson<Employer[]>("employers.json", []);
  return employers.find((e) => e.email === email.toLowerCase());
}

export async function createEmployer(
  email: string,
  passwordHash: string,
  company: string
): Promise<Employer> {
  const employers = await readJson<Employer[]>("employers.json", []);
  const employer: Employer = {
    email: email.toLowerCase(),
    passwordHash,
    company,
    createdAt: new Date().toISOString(),
  };
  employers.push(employer);
  await writeJson("employers.json", employers);
  return employer;
}

export async function listPostings(): Promise<EmployerPosting[]> {
  return readJson<EmployerPosting[]>("postings.json", []);
}

export async function addPosting(posting: EmployerPosting): Promise<void> {
  const postings = await listPostings();
  postings.push(posting);
  await writeJson("postings.json", postings);
}

export interface SubmissionRecord {
  id: string;
  applicationId: string;
  postingId: string;
  employerEmail: string;
  kind: "job" | "internship" | "scholarship";
  title: string;
  company: string;
  candidateName: string;
  candidateEmail: string;
  coverLetter: string;
  answers: FormAnswer[];
  createdAt: string;
}

export async function saveSubmission(
  submission: SubmissionRecord
): Promise<void> {
  const submissions = await readJson<SubmissionRecord[]>("submissions.json", []);
  submissions.push(submission);
  await writeJson("submissions.json", submissions);
}

export async function listSubmissions(
  employerEmail: string
): Promise<SubmissionRecord[]> {
  const submissions = await readJson<SubmissionRecord[]>("submissions.json", []);
  return submissions.filter((s) => s.employerEmail === employerEmail.toLowerCase());
}

export async function deletePosting(
  id: string,
  employerEmail: string
): Promise<boolean> {
  const postings = await listPostings();
  const next = postings.filter(
    (p) => !(p.id === id && p.employerEmail === employerEmail)
  );
  if (next.length === postings.length) return false;
  await writeJson("postings.json", next);
  return true;
}
