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
- **PDF export** — uses the browser print dialog (`Download PDF` button) with
  dedicated print styles; no server dependency.
- **Autosave** — the resume is stored in `localStorage` in your browser.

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
    api/ai/route.ts    # Mistral-powered actions: summary, bullets, tailor, generate
    page.tsx           # builder page: state, autosave, modals, PDF export
  components/
    Editor.tsx         # structured resume editor with AI buttons
    Preview.tsx        # A4 live preview (modern + classic templates)
    ui.tsx             # small form primitives
  lib/
    types.ts           # resume data model
    sample.ts          # sample data + helpers
```
