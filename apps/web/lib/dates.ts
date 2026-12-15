/**
 * Dates des rendez-vous, affichées dans le fuseau du navigateur du visiteur. L'API envoie de l'UTC.
 * À n'appeler que côté navigateur (après le chargement des données), jamais pendant le rendu serveur.
 */

const CITY: Record<string, string> = { "Africa/Lome": "Lomé", "Africa/Abidjan": "Abidjan", "Europe/Paris": "Paris" };

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Clé de jour locale « AAAA-MM-JJ ». */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** « Lun. 15 déc. » */
export function shortDay(iso: string): string {
  return capitalize(new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" }).format(new Date(iso)));
}

/** « Lundi 15 décembre » */
export function longDay(iso: string): string {
  return capitalize(new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date(iso)));
}

/** « 10:30 » */
export function time(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** Décalage court : « GMT », « GMT+1 ». */
export function offsetLabel(iso?: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "shortOffset" }).formatToParts(
    iso ? new Date(iso) : undefined,
  );
  const value = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  return value.replace(/^(GMT|UTC)([+-]0)?$/, "GMT");
}

/** « votre fuseau, Lomé (GMT) » */
export function timezoneLabel(iso?: string): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  const city = CITY[zone] ?? zone.split("/").pop()?.replace(/_/g, " ") ?? "";
  return city ? `votre fuseau, ${city} (${offsetLabel(iso)})` : `votre fuseau (${offsetLabel(iso)})`;
}

/** Date du jour locale « AAAA-MM-JJ », décalée de n jours. */
export function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dayKey(d.toISOString());
}
