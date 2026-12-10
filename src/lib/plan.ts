"use client";

import { useCallback, useEffect, useState } from "react";

export type Plan = "free" | "premium";

export const PREMIUM_PRICE = "$2";

export interface PlanState {
  plan: Plan;
  since?: string;
}

const PLAN_KEY = "resume-ai-builder:plan:v1";

export function loadPlanState(): PlanState {
  if (typeof window === "undefined") return { plan: "free" };
  try {
    const raw = window.localStorage.getItem(PLAN_KEY);
    if (!raw) return { plan: "free" };
    const parsed = JSON.parse(raw) as PlanState;
    return parsed.plan === "premium" ? parsed : { plan: "free" };
  } catch {
    return { plan: "free" };
  }
}

export function savePlanState(state: PlanState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PLAN_KEY, JSON.stringify(state));
}

export function usePlan() {
  const [state, setState] = useState<PlanState>({ plan: "free" });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is browser-only, so it cannot be read during render
    setState(loadPlanState());
  }, []);

  const upgrade = useCallback(() => {
    const next: PlanState = { plan: "premium", since: new Date().toISOString() };
    savePlanState(next);
    setState(next);
  }, []);

  const downgrade = useCallback(() => {
    const next: PlanState = { plan: "free" };
    savePlanState(next);
    setState(next);
  }, []);

  return {
    plan: state.plan,
    isPremium: state.plan === "premium",
    upgrade,
    downgrade,
  };
}
