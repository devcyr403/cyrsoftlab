"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button, Field, OtpInput } from "@/components/ds";
import { confirmCode, requestCode } from "@/lib/api";
import { track } from "@/lib/track";

/** Durée de validité du code (ACCOUNT_LOGIN_BY_CODE_TIMEOUT côté API). */
const CODE_MINUTES = 10;

export interface CodeLoginProps {
  onStageChange?: (stage: "email" | "code") => void;
  onSuccess: () => void;
  /** Titre focalisé à chaque étape, pour les lecteurs d'écran. */
  headingRef?: (el: HTMLHeadingElement | null) => void;
  headingClass?: string;
  submitLabel?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Connexion sans mot de passe : adresse e-mail, puis code à 6 chiffres reçu par e-mail. */
export function CodeLogin({
  onStageChange,
  onSuccess,
  headingRef,
  headingClass = "heading-2 m-0",
  submitLabel = "Valider et créer mon compte",
}: CodeLoginProps) {
  const [stage, setStage] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [expiresAt, setExpiresAt] = useState(0);
  const [left, setLeft] = useState(CODE_MINUTES);
  const submitted = useRef("");

  useEffect(() => onStageChange?.(stage), [stage, onStageChange]);

  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 60000)));
    tick();
    const id = window.setInterval(tick, 15000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError(value.includes("@") ? "L’adresse semble incomplète, vérifiez la partie après le @." : "Il manque le @ dans l’adresse.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await requestCode(value);
      track("reservation_debut");
      setStage("code");
      setCode("");
      setInfo(stage === "code" ? "Nouveau code envoyé." : "");
      setExpiresAt(Date.now() + CODE_MINUTES * 60000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function check(value = code, e?: FormEvent) {
    e?.preventDefault();
    if (value.length !== 6) {
      setError("Saisissez les 6 chiffres du code.");
      return;
    }
    if (busy || submitted.current === value) return;
    submitted.current = value;
    setBusy(true);
    setError("");
    try {
      const result = await confirmCode(value);
      if (result === "ok") {
        onSuccess();
        return;
      }
      submitted.current = "";
      if (result === "invalid") setError("Ce code ne correspond pas. Vérifiez le dernier e-mail reçu.");
      else if (result === "team") setError("Ce compte appartient à l’équipe : connectez-vous depuis l’administration.");
      else {
        setError("Ce code a expiré ou a été trop souvent mal saisi. Demandez-en un nouveau.");
        setExpiresAt(0);
      }
    } catch (err) {
      submitted.current = "";
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (stage === "email") {
    return (
      <form className="flex flex-col gap-8" onSubmit={send} noValidate>
        <h2 ref={headingRef} tabIndex={-1} className={headingClass}>
          Où pouvons-nous vous écrire ?
        </h2>
        <div className="max-w-[460px]">
          <Field
            label="Votre adresse e-mail"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="nom@entreprise.com"
            help="Nous vous envoyons un code à 6 chiffres. Pas de mot de passe."
            value={email}
            onChange={setEmail}
            error={error || undefined}
            required
          />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" arrow disabled={busy}>
            Recevoir mon code
          </Button>
        </div>
      </form>
    );
  }

  const expired = expiresAt > 0 && left === 0;
  return (
    <form className="flex flex-col gap-8" onSubmit={(e) => check(code, e)} noValidate>
      <h2 ref={headingRef} tabIndex={-1} className={headingClass}>
        Entrez le code reçu
      </h2>
      <p className="body m-0 text-ink-muted">
        Envoyé à {email}.{" "}
        <button
          type="button"
          className="cs-focusable cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-ember-text underline"
          onClick={() => {
            setStage("email");
            setError("");
          }}
        >
          Changer d’adresse
        </button>
      </p>
      <OtpInput
        value={code}
        onChange={(v) => {
          setCode(v);
          if (error) setError("");
        }}
        onComplete={(v) => check(v)}
        invalid={Boolean(error)}
        describedBy="code-aide"
      />
      <p id="code-aide" className={`body-s m-0 ${left <= 1 ? "text-caution" : "text-ink-muted"}`} aria-live="polite">
        {expired ? "Le code a expiré." : `Le code expire dans ${left} min.`}{" "}
        <button
          type="button"
          className="cs-focusable cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-ember-text underline"
          onClick={() => send()}
          disabled={busy}
        >
          Renvoyer le code
        </button>
        {info ? ` ${info}` : null}
      </p>
      {error ? (
        <p role="alert" className="body-s m-0 text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" arrow disabled={busy}>
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={() => setStage("email")}>
          Retour
        </Button>
      </div>
    </form>
  );
}
