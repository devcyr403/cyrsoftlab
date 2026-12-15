import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export interface AssistantChoice {
  label: string;
  href?: string;
  onChoose?: () => void;
}

export interface AssistantMessageProps {
  from?: "assistant" | "visitor";
  name?: string;
  /**
   * Point « en ligne » sur l'avatar. À n'activer que si l'assistant répond réellement :
   * tant que l'assistant IA n'est pas en service (lot 5), les messages sont des textes fixes.
   */
  online?: boolean;
  /** Réponses rapides proposées sous le message (2 à 4). */
  choices?: AssistantChoice[];
  children: ReactNode;
}

/** Message de l'assistant ou du visiteur (design-system/project/components/AssistantMessage). */
export function AssistantMessage({ from = "assistant", name, online = false, choices, children }: AssistantMessageProps) {
  return (
    <div className={cx("cs-msg", `cs-msg--${from}`)}>
      {from === "assistant" ? (
        <span className={cx("cs-msg__avatar", online && "cs-msg__avatar--online")} aria-hidden="true">
          C
        </span>
      ) : null}
      <div className="cs-msg__body">
        <span className="cs-msg__who">{from === "assistant" ? (name ?? "Assistant CyrSoftLab") : "Vous"}</span>
        <div className="cs-msg__bubble">{children}</div>
        {choices?.length ? (
          <div className="cs-msg__chips">
            {choices.map((c) =>
              c.href ? (
                <Link key={c.label} href={c.href} className="cs-chip cs-focusable">
                  {c.label}
                </Link>
              ) : (
                <button key={c.label} type="button" className="cs-chip cs-focusable" onClick={c.onChoose}>
                  {c.label}
                </button>
              ),
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
