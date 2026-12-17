/**
 * Assistant du site (lot 5) : conversation anonyme identifiée par un jeton gardé dans l'onglet
 * (sessionStorage, aucun cookie). L'API répond en mode IA (« online ») ou en mode guidé, à choix.
 */
import { api } from "@/lib/api";

export type Card =
  | { type: "choix"; items: { label: string; value: string; href?: string }[] }
  | { type: "solution"; title: string; text: string; href: string }
  | { type: "creneaux"; title: string; items: string[]; href: string }
  | { type: "reservation"; title: string; href: string }
  | { type: "equipe"; title: string; whatsapp: string; href: string };

export interface AssistantMessage {
  role: "visiteur" | "assistant";
  text: string;
  cards: Card[];
}

export interface Conversation {
  token: string;
  mode: "ia" | "guide";
  online: boolean;
  messages: AssistantMessage[];
}

const KEY = "cs-assistant";
const BASE = "/api/assistant/conversations";

/** Événement global : les boutons « Parler à l'assistant » ouvrent le panneau. */
export const OPEN_EVENT = "cs:assistant";

/** `opener` : l'élément qui ouvre le panneau, pour lui rendre le focus à la fermeture (Safari ne focalise pas un bouton cliqué). */
export function openAssistant(opener?: HTMLElement | null): void {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { opener: opener ?? null } }));
}

function storedToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function storeToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(KEY, token);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* navigation privée stricte : la conversation ne survivra pas au rechargement */
  }
}

/** Reprend la conversation de l'onglet, sinon en ouvre une nouvelle. */
export async function startConversation(path: string): Promise<Conversation> {
  const token = storedToken();
  if (token) {
    const { status, data } = await api<Conversation>(`${BASE}/${encodeURIComponent(token)}`, { expect: [404] });
    if (status === 200) return data;
    storeToken(null);
  }
  const { data } = await api<Conversation>(BASE, { method: "POST", body: { path } });
  storeToken(data.token);
  return data;
}

/** Envoie un message libre ou un choix ; renvoie la conversation avec les nouvelles réponses seulement. */
export async function sendMessage(token: string, payload: { text?: string; choice?: string }): Promise<Conversation> {
  const { data } = await api<Conversation>(`${BASE}/${encodeURIComponent(token)}/messages`, {
    method: "POST",
    body: payload,
  });
  return data;
}
