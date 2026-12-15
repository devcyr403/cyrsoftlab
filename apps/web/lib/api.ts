/**
 * Appels à l'API Django depuis le navigateur. Même origine que le site : en production Caddy envoie /api
 * à Django, en développement et en test Next.js le relaie (next.config.ts). Session par cookie HttpOnly,
 * jeton CSRF lu dans le cookie « csrftoken » et renvoyé dans l'en-tête X-CSRFToken.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: unknown,
  ) {
    super(message);
  }
}

const NETWORK_ERROR = "Connexion au serveur impossible. Vérifiez votre réseau puis réessayez.";
const GENERIC_ERROR = "Une erreur est survenue. Réessayez dans un instant.";

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

let csrfReady: Promise<void> | null = null;

/** Pose le cookie CSRF une fois par page, avant la première écriture. */
function ensureCsrf(): Promise<void> {
  if (csrfToken()) return Promise.resolve();
  csrfReady ??= fetch("/api/comptes/csrf", { credentials: "same-origin" }).then(
    () => undefined,
    () => {
      csrfReady = null;
    },
  );
  return csrfReady;
}

function messageFrom(status: number, body: unknown): string {
  if (body && typeof body === "object") {
    const b = body as { detail?: unknown; errors?: { message?: string }[] };
    if (typeof b.detail === "string") return b.detail;
    if (Array.isArray(b.errors) && b.errors[0]?.message) return b.errors[0].message;
  }
  if (status === 429) return "Trop de tentatives. Patientez quelques minutes puis réessayez.";
  return GENERIC_ERROR;
}

export async function api<T>(
  path: string,
  { method = "GET", body, expect = [] }: { method?: string; body?: unknown; expect?: number[] } = {},
): Promise<{ status: number; data: T }> {
  const write = method !== "GET";
  if (write) await ensureCsrf();
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(write ? { "X-CSRFToken": csrfToken() } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  const text = await response.text();
  let data: unknown = undefined;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (response.ok || expect.includes(response.status)) return { status: response.status, data: data as T };
  throw new ApiError(response.status, messageFrom(response.status, data), data);
}

/* ---------- Comptes (mode API d'allauth, client navigateur) ---------- */

const AUTH = "/api/comptes/browser/v1/auth";

export interface Me {
  email: string;
  first_name: string;
  company: string;
  phone: string;
}

/** Compte connecté, ou null. */
export async function currentUser(): Promise<Me | null> {
  const { data } = await api<Me | null>("/api/comptes/moi");
  return data ?? null;
}

/** Crée le compte s'il manque, puis envoie le code de connexion par e-mail. */
export async function requestCode(email: string): Promise<void> {
  await api("/api/comptes/preparer", { method: "POST", body: { email } });
  // allauth répond 401 « connexion en attente du code » : c'est le cas normal.
  await api(`${AUTH}/code/request`, { method: "POST", body: { email }, expect: [401] });
}

export type ConfirmResult = "ok" | "invalid" | "expired" | "team";

export async function confirmCode(code: string): Promise<ConfirmResult> {
  const { status, data } = await api<{ data?: { flows?: { id: string; is_pending?: boolean }[] } }>(
    `${AUTH}/code/confirm`,
    { method: "POST", body: { code }, expect: [400, 401, 409] },
  );
  if (status === 200) return "ok";
  if (status === 409) return "expired";
  const pending = data?.data?.flows?.find((f) => f.is_pending)?.id;
  if (status === 401 && pending === "mfa_authenticate") return "team";
  if (status === 401 && pending !== "login_by_code") return "expired";
  return "invalid";
}

export async function logout(): Promise<void> {
  await api(`${AUTH}/session`, { method: "DELETE", expect: [401] });
}

/* ---------- Réservation ---------- */

export interface MeetingFormat {
  code: "visio" | "whatsapp" | "telephone" | "rencontre";
  name: string;
  description: string;
  duration_minutes: number;
  requires_confirmation: boolean;
  needs_phone: boolean;
}

export interface Slot {
  start: string;
  end: string;
}

export interface Appointment {
  id: string;
  format: MeetingFormat;
  start: string;
  end: string;
  status: "demande" | "confirme" | "reporte" | "annule" | "honore" | "absent";
  status_label: string;
  project: string;
  phone: string;
  meet_url: string;
  can_change: boolean;
  change_limit_hours: number;
}

const R = "/api/reservation";

export const booking = {
  formats: () => api<MeetingFormat[]>(`${R}/formats`).then((r) => r.data),
  slots: (format: string, from: string, days: number) =>
    api<Slot[]>(`${R}/creneaux?format=${encodeURIComponent(format)}&du=${from}&jours=${days}`).then((r) => r.data),
  hold: (format: string, start: string) => api(`${R}/blocages`, { method: "POST", body: { format, start } }),
  book: (body: {
    format: string;
    start: string;
    project: string;
    phone: string;
    first_name: string;
    company: string;
    plan: { sector: string; tools: string[] } | null;
  }) => api<Appointment>(`${R}/rendez-vous`, { method: "POST", body }).then((r) => r.data),
  mine: () => api<Appointment[]>(`${R}/rendez-vous`).then((r) => r.data),
};

/** Actions sur un rendez-vous : par la session (espace) ou par le lien signé d'un e-mail. */
export interface AppointmentEndpoints {
  slots: (from: string, days: number) => Promise<Slot[]>;
  reschedule: (start: string) => Promise<Appointment>;
  cancel: (reason: string) => Promise<Appointment>;
  icsUrl: string;
}

export function sessionEndpoints(a: Appointment): AppointmentEndpoints {
  const base = `${R}/rendez-vous/${a.id}`;
  return {
    slots: (from, days) => booking.slots(a.format.code, from, days),
    reschedule: (start) => api<Appointment>(`${base}/reporter`, { method: "POST", body: { start } }).then((r) => r.data),
    cancel: (reason) => api<Appointment>(`${base}/annuler`, { method: "POST", body: { reason } }).then((r) => r.data),
    icsUrl: `${base}/ics`,
  };
}

export function tokenEndpoints(token: string): AppointmentEndpoints {
  const base = `${R}/lien/${encodeURIComponent(token)}`;
  return {
    slots: (from, days) => api<Slot[]>(`${base}/creneaux?du=${from}&jours=${days}`).then((r) => r.data),
    reschedule: (start) => api<Appointment>(`${base}/reporter`, { method: "POST", body: { start } }).then((r) => r.data),
    cancel: (reason) => api<Appointment>(`${base}/annuler`, { method: "POST", body: { reason } }).then((r) => r.data),
    icsUrl: `${base}/ics`,
  };
}

export function appointmentByToken(token: string) {
  return api<Appointment>(`${R}/lien/${encodeURIComponent(token)}`, { expect: [404] });
}
