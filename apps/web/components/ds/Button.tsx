import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export interface ButtonProps {
  /** pill = action principale (une par écran) ; ember = action de marque ; glass = secondaire sur dégradé ; ghost = lien souligné orange. */
  variant?: "pill" | "ember" | "glass" | "ghost";
  size?: "md" | "sm";
  /** Ajoute une flèche qui pivote au survol. Pour les actions qui font progresser le récit. */
  arrow?: boolean;
  href?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
}

/** Bouton en pilule de CyrSoftLab (design-system/project/components/Button). */
export function Button({
  variant = "pill",
  size = "md",
  arrow = false,
  href,
  type = "button",
  disabled,
  onClick,
  className,
  children,
}: ButtonProps) {
  const classes = cx("cs-btn cs-focusable", `cs-btn--${variant}`, size === "sm" && "cs-btn--sm", className);
  const content = (
    <>
      {children}
      {arrow ? (
        <span className="cs-btn__arrow" aria-hidden="true">
          →
        </span>
      ) : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={classes} onClick={onClick}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} disabled={disabled} onClick={onClick}>
      {content}
    </button>
  );
}
