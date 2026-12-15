"use client";

import type { MouseEvent } from "react";
import { Tag } from "./Tag";

export interface ToolCardProps {
  title: string;
  /** Le bénéfice client, en une phrase. Pas de nom de technologie. */
  benefit: string;
  /** Ce que l'outil ajoute au prototype vivant (« Paiement mobile »). */
  adds?: string;
  active?: boolean;
  demo?: boolean;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}

/** Carte en verre d'un outil de l'établi (design-system/project/components/ToolCard). */
export function ToolCard({ title, benefit, adds, active = false, demo = false, onClick }: ToolCardProps) {
  return (
    <button type="button" className="cs-tool cs-focusable" aria-pressed={active} onClick={onClick}>
      <span className="cs-tool__orb cs-liquid" aria-hidden="true" />
      <span className="cs-tool__head">
        {demo ? <Tag kind="demo" /> : <span />}
        <span className="cs-tool__check" aria-hidden="true">
          ✓
        </span>
      </span>
      <span className="cs-tool__title" role="heading" aria-level={3}>
        {title}
      </span>
      <span className="cs-tool__benefit">{benefit}</span>
      {adds ? <span className="cs-tool__adds">{(active ? "Ajouté : " : "+ ") + adds}</span> : null}
    </button>
  );
}
