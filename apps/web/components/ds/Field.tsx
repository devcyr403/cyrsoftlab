"use client";

import { type ChangeEvent, useId } from "react";
import { cx } from "@/lib/cx";

export interface FieldProps {
  /** Toujours visible, jamais remplacé par le placeholder. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel";
  autoComplete?: string;
  placeholder?: string;
  /** Pourquoi on demande l'information. */
  help?: string;
  /** Message qui dit comment corriger ; remplace l'aide. */
  error?: string;
  required?: boolean;
  multiline?: boolean;
  name?: string;
  inputMode?: "text" | "email" | "tel" | "numeric";
}

/** Champ avec libellé, aide et erreur (design-system/project/components/Field). */
export function Field({ label, value, onChange, type = "text", help, error, multiline, ...rest }: FieldProps) {
  const id = useId();
  const helpId = `${id}-aide`;
  const props = {
    id,
    className: "cs-field__input",
    value,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value),
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || help ? helpId : undefined,
    ...rest,
  };
  return (
    <div className={cx("cs-field", error && "cs-field--error")}>
      <label className="cs-field__label" htmlFor={id}>
        {label}
      </label>
      {multiline ? <textarea {...props} /> : <input type={type} {...props} />}
      {error || help ? (
        <span className="cs-field__help" id={helpId}>
          {error ? `Erreur : ${error}` : help}
        </span>
      ) : null}
    </div>
  );
}
