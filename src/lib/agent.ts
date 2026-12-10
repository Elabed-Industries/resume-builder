import {
  callMistral,
  parseJsonObject,
  resumeDigest,
  tailorResume,
} from "@/lib/mistral";
import type { Application, Job, Resume, Scholarship } from "@/lib/types";

interface ApplicationPackage {
  coverLetter?: string;
  matchScore?: number;
  keywords?: string[];
}

interface ScholarshipPackage {
  motivationLetter?: string;
  documents?: string[];
  matchScore?: number;
}

export async function buildScholarshipApplication(
  resume: Resume,
  scholarship: Scholarship
): Promise<Application> {
  const description = scholarship.description.slice(0, 6000);
  const tailored = await callMistral(
    [
      `Tailor this resume/CV for a scholarship application described below.`,
      `Rules: this is an ACADEMIC CV — put education, academic achievements, research, projects, and leadership first; reorder and rephrase emphasis toward the scholarship's goals and values; keep every fact true to the original resume; do not invent degrees, awards, publications, or dates; keep dates in "YYYY-MM" format.`,
      `Resume:`,
      resumeDigest(resume),
      `Scholarship:`,
      `Title: ${scholarship.title}`,
      `Description (may be truncated):`,
      description,
      `Respond with JSON exactly in this shape (no extra keys, empty strings when unknown):`,
      `{ "personal": { "fullName": "", "title": "", "email": "", "phone": "", "location": "", "website": "", "linkedin": "", "github": "" }, "summary": "", "experience": [ { "company": "", "role": "", "location": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM or empty", "bullets": [""] } ], "education": [ { "school": "", "degree": "", "location": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM", "details": "" } ], "projects": [ { "name": "", "description": "", "link": "", "tech": "" } ], "skills": [""] }`,
    ].join("\n\n"),
    true
  );
  const parsedCv = parseJsonObject<Resume>(tailored);

  const packageContent = await callMistral(
    [
      `The candidate is applying for the scholarship below. Prepare their application documents.`,
      `Candidate resume:`,
      resumeDigest(resume),
      `Scholarship:`,
      `Title: ${scholarship.title}`,
      `Description (may be truncated):`,
      description,
      `Rules for the motivation letter: 4-5 short paragraphs, plain text, no letterhead, no addresses, no placeholder brackets. Connect the candidate's real background and goals to the scholarship's mission and field of study; keep every claim true to the resume; end with a forward-looking commitment paragraph.`,
      `documents: list the typical required documents for this scholarship as a short checklist (e.g. Transcripts, Two recommendation letters, Passport copy, English proficiency test) — maximum 8 items, only standard ones.`,
      `matchScore: integer 0-100 estimating how well the candidate fits, based only on provided facts.`,
      `Respond with JSON exactly:`,
      `{ "motivationLetter": "...", "documents": ["..."], "matchScore": 0 }`,
    ].join("\n\n"),
    true
  );
  const parsed = parseJsonObject<ScholarshipPackage>(packageContent);
  if (!parsed.motivationLetter) {
    throw new Error("AI response was missing a motivation letter.");
  }
  return {
    id: Math.random().toString(36).slice(2, 10),
    kind: "scholarship",
    jobId: scholarship.id,
    title: scholarship.title,
    company: scholarship.provider || scholarship.source,
    url: scholarship.url,
    source: scholarship.source,
    deadline: scholarship.deadline,
    matchScore:
      typeof parsed.matchScore === "number"
        ? Math.max(0, Math.min(100, Math.round(parsed.matchScore)))
        : null,
    keywords: [],
    resume: parsedCv,
    coverLetter: parsed.motivationLetter.trim(),
    documents: Array.isArray(parsed.documents)
      ? parsed.documents.slice(0, 8)
      : [],
    createdAt: new Date().toISOString(),
  };
}

export async function buildApplication(
  resume: Resume,
  job: Job
): Promise<Application> {
  const description = job.description.slice(0, 6000);
  const tailored = await tailorResume(resume, description);
  const content = await callMistral(
    [
      `The candidate wants to apply to the job below. Evaluate fit and draft their application package.`,
      `Candidate resume:`,
      resumeDigest(tailored),
      `Job:`,
      `Title: ${job.title}`,
      `Company: ${job.company || "unknown"}`,
      `Description (may be truncated):`,
      description,
      `Rules for the cover letter: 3-4 short paragraphs, plain text only, no letterhead, no addresses, no date, no placeholder brackets. Highlight the strongest matching experience from the resume, keep every claim true to the resume, end with a call to action.`,
      `Rules for keywords: list up to 8 important skills or requirements from the job description the resume should emphasize.`,
      `matchScore: integer 0-100 estimating how well the resume matches the job, based only on provided facts.`,
      `Respond with JSON exactly:`,
      `{ "coverLetter": "...", "matchScore": 0, "keywords": ["...", "..."] }`,
    ].join("\n\n"),
    true
  );
  const parsed = parseJsonObject<ApplicationPackage>(content);
  if (!parsed.coverLetter) {
    throw new Error("AI response was missing a cover letter.");
  }
  return {
    id: Math.random().toString(36).slice(2, 10),
    kind: "job",
    jobId: job.id,
    title: job.title,
    company: job.company,
    url: job.url,
    source: job.source,
    matchScore:
      typeof parsed.matchScore === "number"
        ? Math.max(0, Math.min(100, Math.round(parsed.matchScore)))
        : null,
    keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 8) : [],
    resume: tailored,
    coverLetter: parsed.coverLetter.trim(),
    createdAt: new Date().toISOString(),
    postingId: job.postingId,
    contactEmail: job.contactEmail,
  };
}
