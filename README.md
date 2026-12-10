# ResumeAI Builder

A resume/CV builder with a live A4 preview and AI assistance powered by the
[Mistral API](https://docs.mistral.ai/).

## Features

- **AI chat assistant** — a Le Chat-style conversation with streaming replies,
  suggestion prompts, and a stop button. The assistant sees your live resume:
  ask it to rewrite the summary, review you like a recruiter, or change
  anything — when it edits the resume it returns the full updated version with
  a one-click "Apply to resume" card.
- **Structured editor** — personal details, summary, experience, education,
  projects, and skills with add/remove entries.
- **Live A4 preview** — zoomable, print-accurate preview with two templates
  (Modern, Classic) and a customizable accent color.
- **Scholarship search & application files** — search 4 open scholarship
  portals (OpportunitiesForAfricans, AfterSchoolAfrica, OpportunitiesCorners,
  ScholarshipsCorner) with deadlines and funding status extracted
  automatically, or paste any scholarship you found. The agent prepares a full
  application file per scholarship: an academic CV (education-first), a
  motivation letter, a required-documents checklist, and a fit score.
- **AI generate from notes** — paste rough career notes and Mistral drafts a
  full structured resume.
- **AI tailor to a job** — paste a job description and AI rewrites emphasis
  and wording to match it (without inventing facts).
- **AI summary & bullet improvement** — one-click drafting for the summary and
  achievement bullets.
- **Job search** — aggregated from 5 open job boards (Remotive, Arbeitnow,
  RemoteOK, Jobicy, Himalayas) with no API keys required; or paste any
  posting you found elsewhere (including LinkedIn) into the "Paste a job"
  form.
- **Internships filter** — filter search results by Jobs / Internships in the
  job search tab.
- **Employer portal** (`/employer`) — companies register, log in, and publish
  jobs and internships. Postings appear instantly in candidate searches and
  in the matching agent's pre-filter (source: "Employer"). Sessions use an
  HMAC-signed httpOnly cookie; passwords are scrypt-hashed. Data is stored in
  a local JSON file (`data/`, gitignored) — swap for a real database before
  hosting on serverless platforms.
- **Notifications** — when the auto-pilot agent generates new application
  packages, users get browser push notifications (permission is requested
  when the agent starts) plus the live agent log and Applications badge.
- **Auto-pilot agent** — start it once and it re-searches every 5–60 minutes:
  a free keyword-based matcher pre-scores every posting against the user's
  skills and target title, and only the top matches above your threshold get
  the (paid) AI treatment — a tailored resume, cover letter, match score, and
  keyword suggestions per job. A live log shows what the agent did in each
  cycle.
- **Agentic application packages** — select up to 5 jobs and the agent
  generates, for each one: a tailored resume, a cover letter, a match score,
  and the keywords worth emphasizing. Everything is saved in an applications
  tracker.
- **Applier agent (human-in-the-loop)** — when you confirm a package (you
  reviewed it, the opportunity suits your profile, and the facts are
  accurate), the applier agent submits it for you. Postings published by
  employers on the platform are delivered straight to their dashboard;
  external postings get a ready-to-send email draft plus auto-filled answers
  for every standard application form question (experience, skills, fit,
  availability). Employers see every incoming candidate in their portal.
- **PDF export** — uses the browser print dialog (`Download PDF` button) with
  dedicated print styles; no server dependency.
- **Autosave** — the resume and application packages are stored in
  `localStorage` in your browser.

> **Why no LinkedIn auto-apply?** LinkedIn's job APIs are partner-restricted
> and automating applications through a member account violates their User
> Agreement (it risks account suspension). Instead, copy any LinkedIn job
> posting into "Paste a job" — the agent prepares the full application
> package and you submit it yourself in one click.

## Environment variables (full list)

```
MISTRAL_API_KEY=…        # required for AI features
MISTRAL_MODEL=…          # optional, default mistral-small-latest
AUTH_SECRET=…            # optional, secret for employer session cookies — set a strong value in production
```

## Getting started

```bash
npm install
cp .env.example .env.local   # then add your Mistral API key
npm run dev
```

Open http://localhost:3000.

### Mistral API key

1. Create a key at <https://console.mistral.ai/>.
2. Put it in `.env.local`:

```
MISTRAL_API_KEY=your_key_here
MISTRAL_MODEL=mistral-small-latest   # optional, this is the default
```

Without a key, the editor, preview, templates, and PDF export all still work —
only the AI buttons return an error.

## Tech

- Next.js (App Router) + React + TypeScript
- Tailwind CSS v4
- Mistral chat completions API via a single route handler (`src/app/api/ai/route.ts`)

## Project structure

```
src/
  app/
    api/ai/route.ts    # Mistral-powered actions: summary, bullets, tailor, application, generate
    api/chat/route.ts  # streaming AI chat assistant (SSE → plain text), resume-aware
    api/auth/…         # employer register / login / logout / me (session cookie)
    api/employer/postings/… # employer job & internship postings (auth-protected)
    api/jobs/route.ts  # job search aggregation (5 open boards + employer postings, no keys)
    api/scholarships/route.ts # scholarship search (4 open portals, no keys)
    employer/page.tsx  # employer portal: login, signup, publish postings
    api/agent/route.ts # agentic pipeline: tailored resume + cover letter + match per job
    api/apply/route.ts # applier agent: confirmation gate → submission to employer or email pack
    api/employer/applications/route.ts # employer view of received applications
    api/watch/route.ts # auto-pilot cycle: search → free pre-filter → AI on top matches
    page.tsx           # tabs (builder / jobs / applications), autopilot loop, autosave, PDF export
  components/
    Chat.tsx           # AI chat assistant (streaming bubbles, suggestions, apply-resume card)
    Editor.tsx         # structured resume editor with AI buttons
    Preview.tsx        # A4 live preview (modern + classic templates)
    JobSearch.tsx      # job search + paste-a-job form
    ScholarshipSearch.tsx # scholarship search + paste-a-scholarship form
    Autopilot.tsx      # agent controls (query, interval, threshold, budget) + live log
    Applications.tsx   # application package tracker
    ui.tsx             # small form primitives
  lib/
    apply.ts           # form answers auto-fill + email draft builder
    auth.ts            # password hashing + signed session cookies
    store.ts           # local JSON data store (employers, postings)
    jobs.ts            # job board fetchers + normalization + dedupe
    scholarships.ts    # scholarship portal fetchers + deadline/funding extraction
    matcher.ts         # free heuristic pre-filter (zero AI cost)
    agent.ts           # application package builder
    mistral.ts         # shared Mistral client + prompts
    types.ts           # resume, job, and application data models
    sample.ts          # sample data + helpers
```

### How the agent keeps costs down

1. **Free pre-filter** (`lib/matcher.ts`): every posting is scored with plain
   keyword/skill matching against the user's resume — zero API cost.
2. **Budget cap**: only the top 1–5 postings above your match threshold are
   sent to Mistral per cycle.
3. **Dedupe memory**: already-checked job IDs are remembered, so nothing is
   ever scored or generated twice.
4. **Cheap model by default**: `mistral-small-latest` (override with
   `MISTRAL_MODEL`).
