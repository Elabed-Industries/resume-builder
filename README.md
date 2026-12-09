# ResumeAI Builder

A resume/CV builder with a live A4 preview and AI assistance powered by the
[Mistral API](https://docs.mistral.ai/).

## Features

- **Structured editor** — personal details, summary, experience, education,
  projects, and skills with add/remove entries.
- **Live A4 preview** — zoomable, print-accurate preview with two templates
  (Modern, Classic) and a customizable accent color.
- **AI generate from notes** — paste rough career notes and Mistral drafts a
  full structured resume.
- **AI tailor to a job** — paste a job description and AI rewrites emphasis
  and wording to match it (without inventing facts).
- **AI summary & bullet improvement** — one-click drafting for the summary and
  achievement bullets.
- **Job search** — aggregated from open job boards (Remotive, Arbeitnow) with
  no API keys required; or paste any posting you found elsewhere (including
  LinkedIn) into the "Paste a job" form.
- **Agentic application packages** — select up to 5 jobs and the agent
  generates, for each one: a tailored resume, a cover letter, a match score,
  and the keywords worth emphasizing. Everything is saved in an applications
  tracker with a link to the original posting for one-click human submission.
  It prepares applications; it never submits anything on your behalf.
- **PDF export** — uses the browser print dialog (`Download PDF` button) with
  dedicated print styles; no server dependency.
- **Autosave** — the resume and application packages are stored in
  `localStorage` in your browser.

> **Why no LinkedIn auto-apply?** LinkedIn's job APIs are partner-restricted
> and automating applications through a member account violates their User
> Agreement (it risks account suspension). Instead, copy any LinkedIn job
> posting into "Paste a job" — the agent prepares the full application
> package and you submit it yourself in one click.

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
    api/jobs/route.ts  # job search aggregation (Remotive + Arbeitnow, no keys)
    api/agent/route.ts # agentic pipeline: tailored resume + cover letter + match per job
    page.tsx           # tabs (builder / jobs / applications), state, autosave, PDF export
  components/
    Editor.tsx         # structured resume editor with AI buttons
    Preview.tsx        # A4 live preview (modern + classic templates)
    JobSearch.tsx      # job search + paste-a-job form
    Applications.tsx   # application package tracker
    ui.tsx             # small form primitives
  lib/
    mistral.ts         # shared Mistral client + prompts
    types.ts           # resume, job, and application data models
    sample.ts          # sample data + helpers
```
