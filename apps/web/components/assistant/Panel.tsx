"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { AssistantMessage, Button, Tag } from "@/components/ds";
import { ApiError } from "@/lib/api";
import {
  type AssistantMessage as Message,
  type Card,
  type Conversation,
  sendMessage,
  startConversation,
} from "@/lib/assistant";

const MAX_LENGTH = 500;
const DISCLOSURE_START = "Je suis un assistant automatique";

interface PanelProps {
  open: boolean;
  onClose: () => void;
}

/** Panneau de l'assistant (maquettes/project/Assistant.dc.html) : plein écran sur mobile. */
export function Panel({ open, onClose }: PanelProps) {
  const pathname = usePathname();
  const titleId = useId();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // Première ouverture : reprise de la conversation de l'onglet, sinon nouvelle conversation.
  useEffect(() => {
    if (!open || started.current) return;
    started.current = true;
    setPending(true);
    startConversation(pathname)
      .then((c) => {
        setConversation(c);
        setMessages(c.messages);
      })
      .catch((e: unknown) => {
        started.current = false;
        setError(e instanceof ApiError ? e.message : "L’assistant ne répond pas. Réessayez dans un instant.");
      })
      .finally(() => setPending(false));
  }, [open, pathname]);

  // À l'ouverture, le focus va dans le panneau ; Échap le referme.
  useEffect(() => {
    if (!open) return;
    (input.current ?? heading.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, conversation?.mode]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    end.current?.scrollIntoView({ block: "end", behavior: reduce ? "auto" : "smooth" });
  }, [messages, pending]);

  const send = useCallback(
    async (payload: { text?: string; choice?: string }, label: string) => {
      if (!conversation || pending) return;
      setError("");
      setPending(true);
      setMessages((m) => [...m, { role: "visiteur", text: label, cards: [] }]);
      try {
        const reply = await sendMessage(conversation.token, payload);
        setConversation((c) => (c ? { ...c, mode: reply.mode, online: reply.online } : c));
        setMessages((m) => [...m, ...reply.messages]);
      } catch (e) {
        // Le message n'est pas parti : on le retire du fil et on le rend au champ.
        setMessages((m) => m.slice(0, -1));
        if (payload.text) setText(payload.text);
        setError(e instanceof ApiError ? e.message : "L’assistant ne répond pas. Réessayez dans un instant.");
      } finally {
        setPending(false);
      }
    },
    [conversation, pending],
  );

  // En mode IA, toucher un choix envoie son libellé comme un message ; en mode guidé, sa valeur.
  const choose = (label: string, value: string) =>
    send(conversation?.mode === "ia" ? { text: label } : { choice: value }, label);

  const askTeam = () =>
    conversation?.mode === "ia"
      ? send({ text: "Je veux parler à l’équipe." }, "Je veux parler à l’équipe.")
      : send({ choice: "equipe" }, "Parler à l’équipe");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    void send({ text: value }, value);
  };

  const lastAssistant = messages.findLastIndex((m) => m.role === "assistant");
  const guided = conversation?.mode === "guide";

  return (
    <section
      id="cs-assistant"
      className="cs-assist cs-glass"
      role="dialog"
      aria-labelledby={titleId}
      hidden={!open}
    >
      <header className="cs-assist__head">
        <span className="cs-assist__avatar" aria-hidden="true">
          C
        </span>
        <div className="cs-assist__id">
          <h2 id={titleId} ref={heading} tabIndex={-1} className="cs-assist__title">
            Assistant CyrSoftLab
          </h2>
          {conversation?.online ? <Tag kind="live">En ligne</Tag> : null}
        </div>
        <Button variant="glass" size="sm" onClick={askTeam} disabled={!conversation || pending}>
          Parler à l’équipe
        </Button>
        <button type="button" className="cs-assist__close cs-focusable" aria-label="Fermer l’assistant" onClick={onClose}>
          ×
        </button>
      </header>

      <div className="cs-assist__log" role="log" aria-live="polite" aria-relevant="additions" aria-busy={pending}>
        {messages.map((m, i) =>
          m.role === "assistant" && i === 0 && m.text.startsWith(DISCLOSURE_START) ? (
            <p key={i} className="body-s cs-assist__notice">
              {m.text}
            </p>
          ) : (
            <div key={i} className="cs-assist__item">
              <AssistantMessage
                from={m.role === "visiteur" ? "visitor" : "assistant"}
                online={Boolean(conversation?.online)}
                choices={
                  i === lastAssistant && !pending
                    ? m.cards
                        .filter((c) => c.type === "choix")
                        .flatMap((c) => c.items)
                        .map((item) =>
                          item.href
                            ? { label: item.label, href: item.href }
                            : { label: item.label, onChoose: () => void choose(item.label, item.value) },
                        )
                    : undefined
                }
              >
                {m.text}
              </AssistantMessage>
              {m.cards
                .filter((c) => c.type !== "choix")
                .map((c, j) => (
                  <CardView key={j} card={c} />
                ))}
            </div>
          ),
        )}
        {pending ? <p className="body-s cs-assist__typing">L’assistant écrit…</p> : null}
        <div ref={end} />
      </div>

      {error ? (
        <p role="alert" className="body-s cs-assist__error">
          {error}
        </p>
      ) : null}

      {guided ? (
        <p className="body-s cs-assist__foot">
          Mode simplifié : touchez une réponse ci-dessus, ou{" "}
          <Link href="/reserver" className="cs-focusable text-ember-text underline">
            réservez un échange
          </Link>
          .
        </p>
      ) : (
        <form className="cs-assist__form" onSubmit={submit}>
          <label htmlFor="cs-assistant-msg" className="sr-only">
            Votre message
          </label>
          <input
            id="cs-assistant-msg"
            ref={input}
            className="cs-field__input cs-assist__input"
            placeholder="Écrivez votre message…"
            autoComplete="off"
            maxLength={MAX_LENGTH}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!conversation}
          />
          <button
            type="submit"
            className="cs-assist__send cs-focusable"
            aria-label="Envoyer"
            disabled={!conversation || pending || !text.trim()}
          >
            →
          </button>
        </form>
      )}
    </section>
  );
}

function CardView({ card }: { card: Card }) {
  switch (card.type) {
    case "solution":
      return (
        <div className="cs-assist__card cs-assist__card--sol">
          <span className="annotation">Recommandation</span>
          <span className="cs-assist__sol-title">{card.title}</span>
          <span className="body-s">{card.text}</span>
          <Link href={card.href} className="cs-focusable cs-assist__sol-link">
            Voir la solution
          </Link>
        </div>
      );
    case "creneaux":
      return (
        <div className="cs-assist__card">
          <span className="annotation">{card.title}</span>
          <ul className="cs-assist__slots">
            {card.items.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <Button href={card.href} size="sm" arrow>
            Choisir un créneau
          </Button>
        </div>
      );
    case "reservation":
      return (
        <div className="cs-assist__card">
          <Button href={card.href} size="sm" arrow>
            Réserver un échange
          </Button>
        </div>
      );
    case "equipe":
      return (
        <div className="cs-assist__card cs-assist__card--team">
          <span className="annotation cs-assist__live">L’équipe est prévenue</span>
          <div className="flex flex-wrap gap-2">
            {card.whatsapp ? (
              <Button href={card.whatsapp} variant="glass" size="sm">
                Écrire sur WhatsApp
              </Button>
            ) : null}
            <Button href={card.href} size="sm" arrow>
              Réserver un échange
            </Button>
          </div>
        </div>
      );
    default:
      return null;
  }
}
