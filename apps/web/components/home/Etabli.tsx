"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AssistantMessage, Button, Tag, ToolCard, type AssistantChoice } from "@/components/ds";
import { SECTORS } from "@/lib/content/etabli";
import { useFinePointer, useReducedMotion } from "@/lib/motion";
import { usePlan } from "@/lib/plan";
import { trackOnce } from "@/lib/track";
import { PlanPhone } from "./PlanPhone";

/** Chapitre 2, l'établi : le visiteur choisit son métier, pose des outils et voit son prototype se remplir. */
export function Etabli() {
  const { sector, activeIds, activeTools, setSector, toggleTool } = usePlan();
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const [announce, setAnnounce] = useState("");
  // Le dock n'apparaît que lorsque la zone de travail occupe l'écran : il ne recouvre jamais le titre.
  const work = useRef<HTMLDivElement>(null);
  const [dockShown, setDockShown] = useState(false);
  useEffect(() => {
    const el = work.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setDockShown(Boolean(e?.isIntersecting)), {
      rootMargin: "0px 0px -45% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Puce qui vole de la carte jusqu'au plan : ordinateur seulement, jamais en mouvement réduit.
  function fly(from: HTMLElement, text: string) {
    const dock = document.getElementById("plan-dock");
    if (reduced || !fine || !dock) return;
    const a = from.getBoundingClientRect();
    const b = dock.getBoundingClientRect();
    const chip = document.createElement("span");
    chip.className = "cs-fly";
    chip.textContent = text;
    chip.setAttribute("aria-hidden", "true");
    document.body.append(chip);
    const anim = chip.animate(
      [
        { transform: `translate(${a.left + a.width / 2}px, ${a.top + 24}px) scale(1)`, opacity: 1 },
        {
          transform: `translate(${(a.left + b.left) / 2}px, ${Math.min(a.top, b.top) - 120}px) scale(1.1)`,
          opacity: 1,
          offset: 0.5,
        },
        { transform: `translate(${b.left + 24}px, ${b.top + 8}px) scale(0.6)`, opacity: 0 },
      ],
      { duration: 650, easing: "cubic-bezier(0.5, 0, 0.3, 1)" },
    );
    anim.onfinish = () => {
      chip.remove();
      dock.animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], { duration: 450, easing: "cubic-bezier(0.3, 1.6, 0.5, 1)" });
    };
  }

  function onTool(id: string, adds: string, title: string, e?: MouseEvent<HTMLButtonElement>) {
    const on = toggleTool(id);
    trackOnce("etabli");
    setAnnounce(on ? `${title} ajouté à votre plan.` : `${title} retiré de votre plan.`);
    if (on && e) fly(e.currentTarget, adds);
  }

  const next = sector.tools.find((t) => !activeIds.includes(t.id));
  const choices: AssistantChoice[] = [];
  if (next) choices.push({ label: `Ajouter : ${next.title}`, onChoose: () => onTool(next.id, next.adds, next.title) });
  choices.push({ label: "Emporter mon plan", href: "/reserver" });

  const n = activeTools.length;
  // Textes de la maquette (maquettes/project/Main.dc.html) : messages fixes, pas d'IA.
  const message =
    n === 0
      ? "Ajoutez un premier outil : je vous montre ce qu’il change pour vos clients."
      : `Avec ${n} outil${n > 1 ? "s" : ""}, ${sector.planTitle.toLowerCase()} prend forme. On en parle avec l’équipe ?`;

  return (
    <section id="etabli" aria-labelledby="etabli-titre" className="scroll-mt-8">
      <div className="cs-chapter">
        <div className="cs-chapter__head">
          <p className="label cs-kicker m-0">L’établi — étape 01</p>
          <h2 id="etabli-titre" className="display-l m-0 text-ink">
            Que fait votre entreprise ?
          </h2>
          <p className="lead m-0 text-ink-muted">
            Choisissez votre métier, puis ajoutez les outils qui vous manquent. Le téléphone se construit avec vous.
          </p>
        </div>

        <div className="cs-seg" role="group" aria-label="Votre métier">
          {SECTORS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="cs-seg__opt cs-focusable"
              aria-pressed={s.id === sector.id}
              onClick={() => setSector(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div ref={work} className="flex flex-col gap-12">
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-12 lg:grid-cols-[1.1fr_1fr]">
            <div className="flex flex-col gap-8">
              <div className="cs-tools">
                {sector.tools.map((t) => (
                  <div key={t.id} className="cs-tools__item">
                    <ToolCard
                      title={t.title}
                      benefit={t.benefit}
                      adds={t.adds}
                      demo
                      active={activeIds.includes(t.id)}
                      onClick={(e) => onTool(t.id, t.adds, t.title, e)}
                    />
                  </div>
                ))}
              </div>
              <AssistantMessage name="Assistant CyrSoftLab" choices={choices}>
                {message}
              </AssistantMessage>
            </div>
            <div className="relative h-[340px] md:h-[620px] lg:sticky lg:top-8">
              <PlanPhone />
            </div>
          </div>

          <div
            id="plan-dock"
            className={`cs-dock cs-glass${dockShown ? "" : " cs-dock--hidden"}`}
            aria-label="Votre plan"
            role="region"
          >
            <div className="flex min-w-0 flex-col">
              <span className="cs-dock__title">{n ? `Votre plan · ${n} outil${n > 1 ? "s" : ""}` : "Votre plan"}</span>
              <span className="cs-dock__line truncate">
                {n ? `${sector.label} : ${activeTools.map((t) => t.adds).join(", ")}` : "Ajoutez un outil pour commencer"}
              </span>
            </div>
            <Tag kind="demo" className="max-sm:hidden">
              DÉMO
            </Tag>
            <Button href="/reserver" size="sm" arrow>
              Emporter mon plan
            </Button>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>
    </section>
  );
}
