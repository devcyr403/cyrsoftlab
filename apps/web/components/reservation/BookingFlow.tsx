"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Field } from "@/components/ds";
import {
  ApiError,
  type Appointment,
  booking,
  currentUser,
  logout,
  type MeetingFormat,
  type Slot,
  sessionEndpoints,
} from "@/lib/api";
import { longDay, offsetLabel, time } from "@/lib/dates";
import { readStoredPlan } from "@/lib/plan";
import { type Sector, SECTORS, type Tool } from "@/lib/content/etabli";
import { cx } from "@/lib/cx";
import { signaler } from "@/lib/suivi";
import { AppointmentCard } from "./AppointmentCard";
import { CodeLogin } from "./CodeLogin";
import { SlotChooser } from "./SlotChooser";

const STEPS = ["E-mail", "Code", "Projet", "Format", "Créneau", "Confirmation"];

interface Details {
  name: string;
  company: string;
  phone: string;
  when: string;
  project: string;
}

function projectFromPlan(plan: { sector: Sector; tools: Tool[] } | null): string {
  if (!plan || plan.tools.length === 0) return "";
  return `${plan.sector.label}. Outils choisis dans l’établi : ${plan.tools.map((t) => t.title).join(", ")}.`;
}

/** Parcours de réservation de la maquette : e-mail, code, projet, format, créneau, confirmation. */
/** `sectors` : métiers et outils de l'établi avec les textes de l'admin (libellés du plan repris). */
export function BookingFlow({ sectors = SECTORS }: { sectors?: Sector[] }) {
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState<{ sector: Sector; tools: Tool[] } | null>(null);
  const [details, setDetails] = useState<Details>({ name: "", company: "", phone: "", when: "", project: "" });
  const [formats, setFormats] = useState<MeetingFormat[]>([]);
  const [format, setFormat] = useState<MeetingFormat | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const moved = useRef(false);

  // Au chargement : plan de l'établi, formats, et session déjà ouverte (on saute e-mail et code).
  // Sans attendre l'API : le formulaire d'e-mail est rendu dès le premier affichage.
  useEffect(() => {
    const stored = readStoredPlan(sectors);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- plan lu une fois dans localStorage
    setPlan(stored);
    setDetails((d) => ({ ...d, project: d.project || projectFromPlan(stored) }));
    booking.formats().then(setFormats, () => setFormats([]));
    currentUser()
      .then((me) => {
        if (me) {
          setEmail(me.email);
          setDetails((d) => ({ ...d, name: me.first_name, company: me.company, phone: me.phone }));
          setStep(2);
        }
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lecture unique au chargement
  }, []);

  // Le titre de chaque étape reçoit le focus : le lecteur d'écran annonce la nouvelle étape.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus();
  }, [step]);

  const go = useCallback((n: number) => {
    moved.current = true;
    setError("");
    setStep(n);
  }, []);

  const setHeading = useCallback((el: HTMLHeadingElement | null) => {
    heading.current = el;
  }, []);

  const loadSlots = useCallback(
    (from: string, days: number) => booking.slots(format?.code ?? "visio", from, days),
    [format],
  );

  async function afterLogin() {
    // Étape suivante tout de suite ; le profil connu complète les champs dès qu'il arrive.
    go(2);
    const me = await currentUser().catch(() => null);
    if (me) {
      setEmail(me.email);
      setDetails((d) => ({
        ...d,
        name: d.name || me.first_name,
        company: d.company || me.company,
        phone: d.phone || me.phone,
      }));
    }
  }

  async function pickSlot(s: Slot) {
    setSlot(s);
    setError("");
    try {
      await booking.hold(format!.code, s.start);
    } catch (e) {
      setError((e as Error).message);
      setSlot(null);
      if (e instanceof ApiError && e.status === 409) setReloadKey((k) => k + 1);
    }
  }

  async function confirm() {
    if (!format || !slot) return;
    setBusy(true);
    setError("");
    try {
      const project = [details.project.trim(), details.when.trim() ? `Pour quand : ${details.when.trim()}` : ""]
        .filter(Boolean)
        .join("\n\n");
      const a = await booking.book({
        format: format.code,
        start: slot.start,
        project,
        phone: details.phone.trim(),
        first_name: details.name.trim(),
        company: details.company.trim(),
        plan: plan && plan.tools.length ? { sector: plan.sector.id, tools: plan.tools.map((t) => t.id) } : null,
      });
      setAppointment(a);
      // Conversion pour les balises (réservation confirmée ou demande de rencontre envoyée).
      signaler("reservation");
      go(5);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status === 409) {
        setSlot(null);
        setReloadKey((k) => k + 1);
      }
      if (e instanceof ApiError && e.status === 401) go(0);
    } finally {
      setBusy(false);
    }
  }

  function toSlots() {
    if (!format) {
      setError("Choisissez un format.");
      return;
    }
    if (format.needs_phone && !details.phone.trim()) {
      setPhoneError("Indiquez le numéro sur lequel nous vous appelons.");
      return;
    }
    setSlot(null);
    go(4);
  }

  const update = (key: keyof Details) => (value: string) => setDetails((d) => ({ ...d, [key]: value }));
  const planLabel = plan && plan.tools.length ? [plan.sector.label, ...plan.tools.map((t) => t.title)].join(" · ") : "";

  return (
    <div className="flex flex-wrap">
      <aside className="cs-stage box-border flex max-w-full flex-[1_1_380px] flex-col gap-8 p-8 lg:max-w-[460px] lg:p-12">
        <div className="flex flex-col gap-3">
          <h1 className="heading-1 m-0">Réserver un échange</h1>
          <p className="body m-0 text-ink-muted">
            Quelques minutes, sans mot de passe. Votre compte est créé dès que vous validez le code reçu.
          </p>
        </div>
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Étapes de la réservation">
          {STEPS.map((name, i) => {
            const done = i < step;
            const cur = i === step;
            return (
              <li
                key={name}
                aria-current={cur ? "step" : undefined}
                className={cx("flex items-center gap-3 rounded-pill px-4 py-3", cur && "bg-glass")}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "grid size-7 flex-none place-items-center rounded-pill font-mono text-xs",
                    done ? "bg-live text-bg" : cur ? "bg-ember text-on-ember" : "text-ink-muted",
                  )}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span className={cx("text-[15px] font-semibold", done || cur ? "text-ink" : "text-ink-muted")}>{name}</span>
                <span className="annotation ml-auto text-ink-muted">{done ? "fait" : cur ? "en cours" : ""}</span>
              </li>
            );
          })}
        </ol>
        {planLabel ? (
          <div className="cs-glass mt-auto flex flex-col gap-2 rounded-md px-6 py-4">
            <span className="annotation text-ink-muted">Plan joint depuis l’établi</span>
            <span className="text-[15px] font-semibold">{planLabel}</span>
          </div>
        ) : null}
      </aside>

      <section
        aria-label="Étape en cours"
        className="box-border flex min-w-0 max-w-[820px] flex-[999_1_560px] flex-col gap-8 px-5 py-10 sm:p-10 lg:p-16"
      >
        <span className="annotation text-ember-text">
          Étape {step + 1} sur {STEPS.length}
        </span>

        {/* L'étape e-mail s'affiche tout de suite ; une session déjà ouverte mène ensuite à l'étape Projet. */}
        {step <= 1 ? (
          <CodeLogin
            headingRef={setHeading}
            onStageChange={(s) => {
              const n = s === "email" ? 0 : 1;
              if (n !== step) go(n);
            }}
            onSuccess={afterLogin}
          />
        ) : step === 2 ? (
          <form
            className="flex flex-col gap-8"
            onSubmit={(e) => {
              e.preventDefault();
              go(3);
            }}
          >
            <h2 ref={setHeading} tabIndex={-1} className="heading-2 m-0">
              Parlez-nous de votre projet
            </h2>
            {email ? (
              <p className="body-s m-0 text-ink-muted">
                Connecté avec {email}.{" "}
                <button
                  type="button"
                  className="cs-focusable cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-ember-text underline"
                  onClick={async () => {
                    await logout().catch(() => undefined);
                    setEmail("");
                    go(0);
                  }}
                >
                  Changer de compte
                </button>
              </p>
            ) : null}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <Field label="Votre nom" autoComplete="name" value={details.name} onChange={update("name")} />
              <Field
                label="Votre entreprise"
                autoComplete="organization"
                value={details.company}
                onChange={update("company")}
              />
              <Field
                label="Téléphone ou WhatsApp"
                type="tel"
                autoComplete="tel"
                help="Seulement si vous choisissez un appel."
                value={details.phone}
                onChange={update("phone")}
              />
              <Field label="Pour quand ?" placeholder="Ex. avant la rentrée" value={details.when} onChange={update("when")} />
            </div>
            <Field
              multiline
              label="Votre projet en quelques mots"
              help={
                plan && plan.tools.length
                  ? "Prérempli avec votre plan de l’établi : modifiez-le librement."
                  : "Ce que vous voulez faire, pour qui, et ce qui vous bloque aujourd’hui."
              }
              value={details.project}
              onChange={update("project")}
            />
            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" arrow>
                Continuer
              </Button>
            </div>
          </form>
        ) : step === 3 ? (
          <div className="flex flex-col gap-8">
            <h2 ref={setHeading} tabIndex={-1} className="heading-2 m-0">
              Comment préférez-vous échanger ?
            </h2>
            <div role="group" aria-label="Format du rendez-vous" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {formats.map((f) => (
                <button
                  key={f.code}
                  type="button"
                  className="cs-opt cs-focusable"
                  aria-pressed={format?.code === f.code}
                  onClick={() => {
                    setFormat(f);
                    setPhoneError("");
                    setError("");
                  }}
                >
                  <span className="heading-3">{f.name}</span>
                  <span className="body-s text-ink-muted">{f.description}</span>
                  <span className="annotation text-ink-muted">{f.duration_minutes} min</span>
                </button>
              ))}
            </div>
            {format?.needs_phone ? (
              <div className="max-w-[460px]">
                <Field
                  label="Téléphone ou WhatsApp"
                  type="tel"
                  autoComplete="tel"
                  help="Le numéro sur lequel nous vous appelons."
                  value={details.phone}
                  onChange={(v) => {
                    update("phone")(v);
                    setPhoneError("");
                  }}
                  error={phoneError || undefined}
                />
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="body-s m-0 text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-4">
              <Button arrow onClick={toSlots}>
                Choisir un créneau
              </Button>
              <Button variant="ghost" onClick={() => go(2)}>
                Retour
              </Button>
            </div>
          </div>
        ) : step === 4 && format ? (
          <div className="flex flex-col gap-8">
            <h2 ref={setHeading} tabIndex={-1} className="heading-2 m-0">
              Choisissez un créneau
            </h2>
            <SlotChooser load={loadSlots} selected={slot?.start ?? null} onSelect={pickSlot} reloadKey={reloadKey} />
            {error ? (
              <p role="alert" className="body-s m-0 text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-4">
              <Button variant="ember" arrow disabled={!slot || busy} onClick={confirm}>
                {format.requires_confirmation ? "Envoyer la demande" : "Confirmer la réservation"}
              </Button>
              <Button variant="ghost" onClick={() => go(3)}>
                Retour
              </Button>
            </div>
          </div>
        ) : appointment ? (
          <div className="flex flex-col gap-8">
            <div
              aria-hidden="true"
              className="grid size-[72px] place-items-center rounded-pill bg-live text-[34px] font-extrabold text-bg"
            >
              ✓
            </div>
            <h2 ref={setHeading} tabIndex={-1} className="display-l m-0">
              {appointment.status === "demande" ? "Demande envoyée." : "C’est réservé."}
            </h2>
            <p className="body m-0 max-w-[36em] text-ink-muted">
              {appointment.status === "demande"
                ? `Rencontre demandée le ${longDay(appointment.start).toLowerCase()} à ${time(appointment.start)} (${offsetLabel(appointment.start)}). L’équipe vous confirme par e-mail selon ses disponibilités et le lieu.`
                : "Un e-mail de confirmation vient de partir avec tous les détails. Vous recevrez un rappel avant le rendez-vous."}
            </p>
            <AppointmentCard
              appointment={appointment}
              endpoints={sessionEndpoints(appointment)}
              onChange={setAppointment}
            />
            <p className="body-s m-0 text-ink-muted">
              Vos rendez-vous restent dans{" "}
              <Link href="/mon-espace" className="cs-focusable text-ember-text underline">
                votre espace
              </Link>
              .
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
