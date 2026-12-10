"use client";

import type { ReactNode } from "react";
import { PREMIUM_PRICE } from "@/lib/plan";
import { Button } from "./ui";

export function PremiumBadge({ label = "Premium" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
      ✦ {label}
    </span>
  );
}

export function UpgradeModal({
  onClose,
  onUpgrade,
}: {
  onClose: () => void;
  onUpgrade: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-6 py-5 text-white">
          <h2 className="text-lg font-bold">Unlock all AI features</h2>
          <p className="mt-1 text-sm text-blue-100">
            Everything AI — one simple plan, cancel anytime.
          </p>
        </div>
        <div className="space-y-4 p-6">
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-slate-900">
              {PREMIUM_PRICE}
            </span>
            <span className="text-sm font-medium text-slate-500">/ month</span>
          </div>
          <ul className="space-y-2 text-sm text-slate-700">
            {[
              "AI resume generation from notes",
              "Tailor resume to any job description",
              "AI Companion chat with progress tracking",
              "Cover letters & recommendation letters",
              "Requirement fit checks before you apply",
              "Autopilot agent application packages",
            ].map((f) => (
              <li key={f} className="flex items-start gap-2">
                <span className="mt-0.5 text-emerald-500">✓</span>
                {f}
              </li>
            ))}
          </ul>
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
            Always free: CV builder, 10 templates, job &amp; scholarship search,
            opportunity feed, applications tracker, and notifications —
            supported by ads.
          </div>
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Not now</Button>
            <Button
              variant="primary"
              onClick={() => {
                onUpgrade();
                onClose();
              }}
            >
              ✦ Go Premium — {PREMIUM_PRICE}/mo
            </Button>
          </div>
          <p className="text-center text-[11px] text-slate-400">
            Payment provider is not wired yet — this activates Premium locally
            for preview. Plug in Stripe/Lemon Squeezy checkout here.
          </p>
        </div>
      </div>
    </div>
  );
}

export function AdSlot({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`no-print flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-white/60 ${
        compact ? "px-3 py-1.5" : "px-4 py-3"
      }`}
    >
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
          AD
        </span>
        <span>Sponsor slot — free plan is ad-supported so it stays $0 for you.</span>
      </div>
      <a
        href="mailto:ads@elabed.industries"
        className="shrink-0 text-xs font-medium text-slate-400 hover:text-slate-600"
      >
        Advertise with us
      </a>
    </div>
  );
}

export function PremiumLock({
  onUpgrade,
  children,
}: {
  onUpgrade: () => void;
  children: ReactNode;
}) {
  return (
    <span
      className="inline-flex items-center gap-1.5 opacity-60"
      title="Premium feature"
    >
      <span className="pointer-events-none flex items-center">{children}</span>
      <button
        type="button"
        onClick={onUpgrade}
        className="text-xs font-semibold text-amber-600 hover:text-amber-700"
      >
        ✦ Unlock
      </button>
    </span>
  );
}
