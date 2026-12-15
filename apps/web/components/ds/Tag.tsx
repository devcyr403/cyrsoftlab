import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export interface TagProps {
  /** demo = contenu de démonstration, obligatoire sur tout exemple qui n'est pas un vrai projet ; live = fonctionne réellement ; step = numéro d'étape. */
  kind?: "default" | "demo" | "live" | "step";
  /** Sur un fond gradient-ember. */
  onEmber?: boolean;
  className?: string;
  children?: ReactNode;
}

/** Étiquette mono en pilule (design-system/project/components/Tag). */
export function Tag({ kind = "default", onEmber = false, className, children }: TagProps) {
  const text = kind === "demo" && !children ? "Démo" : children;
  return (
    <span className={cx("cs-tag", kind !== "default" && `cs-tag--${kind}`, onEmber && "cs-tag--on-ember", className)}>
      {kind === "demo" ? <>[{text}]</> : text}
    </span>
  );
}
