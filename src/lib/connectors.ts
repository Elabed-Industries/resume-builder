export interface UserConnectorKeys {
  adzunaAppId?: string;
  adzunaAppKey?: string;
  adzunaCountry?: string;
  worqnowCountry?: string;
  joobleApiKey?: string;
}

export const ADZUNA_COUNTRIES = [
  { code: "us", label: "USA" },
  { code: "gb", label: "United Kingdom" },
  { code: "ca", label: "Canada" },
  { code: "au", label: "Australia" },
  { code: "de", label: "Germany" },
  { code: "fr", label: "France" },
  { code: "es", label: "Spain" },
  { code: "it", label: "Italy" },
  { code: "nl", label: "Netherlands" },
  { code: "pl", label: "Poland" },
  { code: "br", label: "Brazil" },
  { code: "mx", label: "Mexico" },
  { code: "in", label: "India" },
  { code: "sg", label: "Singapore" },
  { code: "za", label: "South Africa" },
] as const;

export const WORQNOW_COUNTRIES = [
  { code: "uk", label: "United Kingdom" },
  { code: "usa", label: "USA" },
  { code: "ca", label: "Canada" },
  { code: "au", label: "Australia" },
  { code: "de", label: "Germany" },
  { code: "nl", label: "Netherlands" },
  { code: "ie", label: "Ireland" },
] as const;

export const CONNECTORS_STORAGE_KEY = "rb-user-connectors";

function clean(value: unknown, max = 120): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

export function sanitizeConnectors(input: unknown): UserConnectorKeys {
  if (!input || typeof input !== "object") return {};
  const raw = input as Record<string, unknown>;
  return {
    adzunaAppId: clean(raw.adzunaAppId, 64),
    adzunaAppKey: clean(raw.adzunaAppKey, 64),
    adzunaCountry: clean(raw.adzunaCountry, 4)?.toLowerCase(),
    worqnowCountry: clean(raw.worqnowCountry, 4)?.toLowerCase(),
    joobleApiKey: clean(raw.joobleApiKey, 80),
  };
}

export function loadUserConnectors(): UserConnectorKeys {
  if (typeof window === "undefined") return {};
  try {
    return sanitizeConnectors(
      JSON.parse(window.localStorage.getItem(CONNECTORS_STORAGE_KEY) || "{}")
    );
  } catch {
    return {};
  }
}

export function saveUserConnectors(keys: UserConnectorKeys): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    CONNECTORS_STORAGE_KEY,
    JSON.stringify(sanitizeConnectors(keys))
  );
}

export function hasAdzuna(keys: UserConnectorKeys): boolean {
  return Boolean(
    (keys.adzunaAppId && keys.adzunaAppKey) ||
      (process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY)
  );
}
