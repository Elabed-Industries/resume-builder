"use client";

import { useEffect, useRef, useState } from "react";
import { parseJsonObject, resumeKeys } from "@/lib/mistral";
import type { Resume } from "@/lib/types";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  { icon: "✨", text: "Rewrite my summary so it sounds sharper and more senior" },
  { icon: "🔍", text: "Review my resume like a recruiter and give it a score" },
  { icon: "🧩", text: "What skills are missing for a senior role in my field?" },
  { icon: "✉️", text: "Write a short LinkedIn message to a recruiter at my dream company" },
];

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

export default function Chat({
  resume,
  onApply,
  onOpenBuilder,
}: {
  resume: Resume;
  onApply: (next: Resume) => void;
  onOpenBuilder: () => void;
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
    <div className="mx-auto flex h-[calc(100vh-8.5rem)] max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
            <div
              aria-hidden
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 text-2xl shadow-lg shadow-orange-200"
            >
              🤖
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                How can I help your career today?
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                I can see your live resume — ask me to rewrite, review, or improve it.
              </p>
            </div>
            <div className="grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.text}
                  type="button"
                  onClick={() => void send(s.text)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm text-slate-700 transition hover:border-orange-300 hover:bg-orange-50/50"
                >
                  <span className="mr-2" aria-hidden>{s.icon}</span>
                  {s.text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => {
            if (m.role === "user") {
              return (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-br from-orange-500 to-red-500 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm">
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
                  className="mt-1 h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 p-[2px]"
                >
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-[13px]">
                    🤖
                  </div>
                </div>
                <div className="min-w-0 flex-1 text-sm text-slate-700">
                  {visible ? (
                    <RichText text={visible} />
                  ) : streaming && i === messages.length - 1 ? null : (
                    <p className="text-slate-400">(empty response)</p>
                  )}
                  {streaming && i === messages.length - 1 && (
                    <span aria-hidden className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-orange-500 align-middle" />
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
          <div className="mx-auto max-w-md rounded-xl border border-orange-200 bg-orange-50/70 p-4">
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
                className="rounded-lg bg-gradient-to-br from-orange-500 to-red-500 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:opacity-90"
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
        <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100">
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
            placeholder="Ask me to improve your resume…"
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-sm transition hover:opacity-90 disabled:opacity-30"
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
