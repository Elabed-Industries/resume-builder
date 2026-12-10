"use client";

import { useState } from "react";
import {
  ADZUNA_COUNTRIES,
  WORQNOW_COUNTRIES,
  loadUserConnectors,
  saveUserConnectors,
  type UserConnectorKeys,
} from "@/lib/connectors";
import { Button, Field, TextInput } from "./ui";

export default function ConnectorsModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const [keys, setKeys] = useState<UserConnectorKeys>(loadUserConnectors);
  const [saved, setSaved] = useState(false);

  function save() {
    saveUserConnectors(keys);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  const adzunaReady = Boolean(keys.adzunaAppId && keys.adzunaAppKey);

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">
        Connect your own API credentials. Keys are stored only in this browser
        (localStorage) and sent per-request — never saved on the server. Without
        keys, only the free keyless sources are used.
      </p>

      <div className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Adzuna {adzunaReady ? "✅" : "— optional"}
          </h3>
          <p className="text-xs text-slate-500">
            Adds location-based (non-remote) jobs with salary data in 15
            countries. Free key at developer.adzuna.com.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="App ID">
            <TextInput
              value={keys.adzunaAppId ?? ""}
              onChange={(v) => setKeys((k) => ({ ...k, adzunaAppId: v }))}
              placeholder="xxxxxxxx"
            />
          </Field>
          <Field label="App Key">
            <TextInput
              value={keys.adzunaAppKey ?? ""}
              onChange={(v) => setKeys((k) => ({ ...k, adzunaAppKey: v }))}
              placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            />
          </Field>
          <Field label="Job country">
            <select
              value={keys.adzunaCountry ?? "us"}
              onChange={(e) =>
                setKeys((k) => ({ ...k, adzunaCountry: e.target.value }))
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
            >
              {ADZUNA_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            WorqNow Education — free, no key
          </h3>
          <p className="text-xs text-slate-500">
            Adds structured university scholarship programs (tuition values,
            eligibility) to the scholarship search.
          </p>
        </div>
        <Field label="Education country">
          <select
            value={keys.worqnowCountry ?? "uk"}
            onChange={(e) =>
              setKeys((k) => ({ ...k, worqnowCountry: e.target.value }))
            }
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm sm:w-64"
          >
            {WORQNOW_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Jooble {keys.joobleApiKey ? "✅" : "— optional"}
          </h3>
          <p className="text-xs text-slate-500">
            Adds aggregated jobs per country (free plan: 100 requests/day per
            key per country). Free key at jooble.org/api.
          </p>
        </div>
        <Field label="API key">
          <TextInput
            value={keys.joobleApiKey ?? ""}
            onChange={(v) => setKeys((k) => ({ ...k, joobleApiKey: v }))}
            placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
          />
        </Field>
      </div>

      <div className="flex items-center gap-3">
        <Button variant="primary" onClick={save}>
          {saved ? "Saved ✓" : "Save connectors"}
        </Button>
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}
