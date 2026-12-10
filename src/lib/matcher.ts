import type { Job, Resume } from "./types";

export interface Preferences {
  query: string;
  minScore: number;
  maxPerCycle: number;
  intervalMinutes: number;
  companies?: string[];
}

export const DEFAULT_PREFERENCES: Preferences = {
  query: "",
  minScore: 60,
  maxPerCycle: 2,
  intervalMinutes: 15,
};

export const MAX_PER_CYCLE = 5;

function terms(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((t) => t.length > 2);
}

/**
 * Free, AI-free pre-filter. Scores how well a job matches the user's
 * preferences and resume so that the (paid) AI pass only runs on the
 * most promising postings.
 */
export function heuristicScore(
  resume: Resume,
  job: Job,
  query: string
): number {
  let score = 0;
  const titleLower = job.title.toLowerCase();
  const descLower = job.description.toLowerCase();
  const tagsLower = job.tags.join(" ").toLowerCase();

  const queryTerms = terms(query);
  if (queryTerms.length) {
    const hits = queryTerms.filter((t) => titleLower.includes(t)).length;
    score += 40 * (hits / queryTerms.length);
  } else {
    score += 20;
  }

  const skills = resume.skills.filter(Boolean);
  if (skills.length) {
    const matched = skills.filter(
      (s) =>
        descLower.includes(s.toLowerCase()) || tagsLower.includes(s.toLowerCase())
    );
    score += 40 * (matched.length / skills.length);
  } else {
    score += 20;
  }

  const targetWords = terms(resume.personal.title);
  if (targetWords.length) {
    const hits = targetWords.filter((w) => titleLower.includes(w)).length;
    score += 20 * (hits / targetWords.length);
  } else {
    score += 10;
  }

  return Math.round(Math.min(100, score));
}
