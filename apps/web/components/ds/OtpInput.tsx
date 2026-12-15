"use client";

import { type ClipboardEvent, type KeyboardEvent, useRef } from "react";
import { cx } from "@/lib/cx";

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Reçoit le code dès que tous les chiffres sont saisis. */
  onComplete?: (code: string) => void;
  length?: number;
  label?: string;
  invalid?: boolean;
  describedBy?: string;
}

/**
 * Saisie du code à usage unique (design-system/project/components/OtpInput) : le focus avance seul,
 * Retour arrière recule, un code collé ou proposé par le téléphone remplit toutes les cases.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  label = "Code de vérification",
  invalid,
  describedBy,
}: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const cells = Array.from({ length }, (_, i) => value[i] ?? "");

  function commit(next: string, focusIndex: number) {
    const clean = next.replace(/\D/g, "").slice(0, length);
    onChange(clean);
    refs.current[Math.min(focusIndex, length - 1)]?.focus();
    if (clean.length === length) onComplete?.(clean);
  }

  function handleInput(i: number, raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return;
    // Plusieurs chiffres d'un coup : remplissage automatique du code reçu.
    if (digits.length > 1) {
      commit(value.slice(0, i) + digits, i + digits.length);
      return;
    }
    const chars = cells.slice();
    chars[i] = digits;
    commit(chars.join(""), i + 1);
  }

  function handleKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      e.preventDefault();
      const chars = cells.slice();
      if (chars[i]) {
        chars[i] = "";
        onChange(chars.join("").slice(0, i) + chars.slice(i + 1).join(""));
      } else if (i > 0) {
        onChange(value.slice(0, i - 1));
        refs.current[i - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && i > 0) {
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < length - 1) {
      refs.current[i + 1]?.focus();
    }
  }

  function handlePaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    handleInput(i, e.clipboardData.getData("text"));
  }

  return (
    <div className="cs-otp" role="group" aria-label={label} aria-describedby={describedBy}>
      {cells.map((v, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={cx("cs-otp__cell cs-focusable", v && "cs-otp__cell--filled")}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          // Pas de maxLength : le remplissage automatique colle les six chiffres dans la première case.
          value={v}
          aria-label={`Chiffre ${i + 1} sur ${length}`}
          aria-invalid={invalid || undefined}
          onChange={(e) => handleInput(i, e.target.value.replace(v, "") || e.target.value)}
          onKeyDown={(e) => handleKey(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}
