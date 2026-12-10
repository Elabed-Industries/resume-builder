"use client";

import { useEffect, useRef, useState } from "react";
import { parseJsonObject, resumeKeys } from "@/lib/mistral";
import type { Resume } from "@/lib/types";

interface Message {
  role: "user" | "assistant";
  content: string;
}

function extractResumeFence(text: string): Resume | null {
  const match = text.match(/```resume\s*([\s\S]*?)```/);
  if (!match) return null;
  try {
    const parsed = parseJsonObject<Resume>(match[1]);
    if (!parsed?.personal || !Array.isArray(parsed.experience)) return null;
    return resumeKeys(parsed);
  } catch {
    return null;
  }
}

function hideResumeBlock(text: string, streaming: boolean): string {
  if (streaming) return text.replace(/```resume[\s\S]*$/g, "").trimEnd();
  return text.replace(/```resume\s*[\s\S]*?```/g, "").trim();
}

function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-1.5">
      {text.split("\n").map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const bullet = trimmed.startsWith("- ") || trimmed.startsWith("* ");
        const body = bullet ? trimmed.slice(2) : trimmed;
        const parts = body.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
        const content = parts.map((part, j) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={j} className="font-semibold text-slate-900">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={j}>{part}</span>
          )
        );
        return bullet ? (
          <div key={i} className="flex gap-2 pl-1">
            <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-orange-400" />
            <p className="leading-relaxed">{content}</p>
          </div>
        ) : (
          <p key={i} className="leading-relaxed">{content}</p>
        );
      })}
    </div>
  );
}

const QUICK_ACTIONS = [
  {
    icon: "✉️",
    label: "Cover letter",
    prompt:
      "Write me a professional cover letter based on my resume. Keep it under 250 words, confident but not generic, and leave clear [PLACEHOLDER] spots for company and role.",
  },
  {
    icon: "📜",
    label: "Recommendation letter",
    prompt:
      "Draft a recommendation letter template for me based on my resume, written from the point of view of a manager or professor, with [PLACEHOLDER] spots I can customize.",
  },
  {
    icon: "🎯",
    label: "Fit check",
    prompt:
      "I will paste a job description next. Check my resume against its requirements: list which requirements I clearly meet, which are missing, and give an overall fit score out of 100.",
  },
  {
    icon: "🔍",
    label: "Recruiter review",
    prompt: "Review my resume like a recruiter and give it a score with the 3 fastest wins.",
  },
  {
    icon: "📈",
    label: "Application progress",
    prompt:
      "Help me track my application progress: ask me which applications I have in flight, then build a simple status plan with the next action for each.",
  },
];

export default function Chat({
  resume,
  onApply,
  onOpenBuilder,
  locked,
  onUpgrade,
}: {
  resume: Resume;
  onApply: (next: Resume) => void;
  onOpenBuilder: () => void;
  locked: boolean;
  onUpgrade: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appliedIndex, setAppliedIndex] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || streaming) return;
    if (locked) {
      onUpgrade();
      return;
    }
    setError(null);
    setAppliedIndex(null);
    const history = [...messages, { role: "user" as const, content: clean }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, resume }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: acc };
          return next;
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError(err.message);
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  const last = messages[messages.length - 1];
  const pendingResume =
    last && last.role === "assistant" && !streaming
      ? extractResumeFence(last.content)
      : null;

  return (
    <div className="mx-auto flex h-[calc(100vh-10.5rem)] max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-4 py-3 sm:px-6">
        <div
          aria-hidden
          className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-lg shadow-md shadow-indigo-200"
        >
          ✦
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
            Career Companion
            {locked && (
              <span className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">
                ✦ Premium
              </span>
            )}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {locked ? "Unlock to start chatting" : "Online · sees your live resume"}
          </p>
        </div>
      </div>
      <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
            <div
              aria-hidden
              className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-2xl shadow-lg shadow-indigo-200"
            >
              ✦
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Your career companion is here
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                I can see your live resume — ask me to write letters, check fit,
                review, or improve it. I follow your application progress with you.
              </p>
            </div>
            <div className="grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
              {QUICK_ACTIONS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => void send(s.prompt)}
                  className={`flex items-center gap-2 rounded-xl border bg-white px-4 py-3 text-left text-sm transition ${
                    locked
                      ? "border-slate-200 text-slate-400 hover:border-amber-300"
                      : "border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50"
                  }`}
                >
                  <span aria-hidden>{s.icon}</span>
                  <span className="flex-1">{s.label}</span>
                  {locked && <span aria-hidden>🔒</span>}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => {
            if (m.role === "user") {
              return (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-br from-blue-600 to-indigo-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">
                    {m.content}
                  </div>
                </div>
              );
            }
            const visible = hideResumeBlock(m.content, streaming && i === messages.length - 1);
            return (
              <div key={i} className="flex gap-3">
                <div
                  aria-hidden
                  className="mt-1 h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 p-[2px]"
                >
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-[12px]">
                    ✦
                  </div>
                </div>
                <div className="min-w-0 flex-1 rounded-2xl rounded-bl-md border border-slate-100 bg-white px-4 py-2.5 text-sm text-slate-700 shadow-sm">
                  {visible ? (
                    <RichText text={visible} />
                  ) : streaming && i === messages.length - 1 ? (
                    <span className="flex items-center gap-1 py-1" aria-label="Companion is typing">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300 [animation-delay:120ms]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-300 [animation-delay:240ms]" />
                    </span>
                  ) : (
                    <p className="text-slate-400">(empty response)</p>
                  )}
                  {appliedIndex === i && (
                    <p className="mt-2 text-xs font-medium text-emerald-600">
                      ✓ Applied to your resume
                      <button className="ml-2 underline hover:text-emerald-700" onClick={onOpenBuilder}>
                        open builder →
                      </button>
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
        {error && (
          <p className="mx-auto max-w-lg rounded-lg bg-red-50 px-3 py-2 text-center text-sm text-red-700">
            {error}
          </p>
        )}
        {pendingResume && appliedIndex !== messages.length - 1 && (
          <div className="mx-auto max-w-md rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
            <p className="text-sm font-medium text-slate-800">
              This reply contains an updated version of your resume.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onApply(pendingResume);
                  setAppliedIndex(messages.length - 1);
                }}
                className="rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:opacity-90"
              >
                Apply to resume
              </button>
              <button
                type="button"
                onClick={() => setAppliedIndex(messages.length - 1)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                Discard
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 bg-white px-4 py-3 sm:px-6">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {QUICK_ACTIONS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => void send(s.prompt)}
              className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
                locked
                  ? "border-slate-200 text-slate-400 hover:border-amber-300"
                  : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              }`}
            >
              <span aria-hidden>{s.icon}</span>
              {s.label}
              {locked && <span aria-hidden>🔒</span>}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
                if (inputRef.current) inputRef.current.style.height = "auto";
              }
            }}
            placeholder={locked ? "Go Premium to chat with your companion…" : "Ask me to write, review, or track anything…"}
            className="max-h-40 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          {streaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              title="Stop generating"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50"
            >
              ■
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                void send(input);
                if (inputRef.current) inputRef.current.style.height = "auto";
              }}
              disabled={!input.trim()}
              title="Send"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm transition hover:opacity-90 disabled:opacity-30"
            >
              ↑
            </button>
          )}
        </div>
        <p className="mt-1.5 text-center text-[11px] text-slate-400">
          Powered by Mistral · I never invent facts — I only work with what you provide
        </p>
      </div>
    </div>
  );
}
