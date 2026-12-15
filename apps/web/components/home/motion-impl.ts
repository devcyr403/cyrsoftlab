import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

/** Démarre le défilement doux, les apparitions, le foyer mobile et le curseur braise. Renvoie le nettoyage. */
export function startMotion({ finePointer }: { finePointer: boolean }): () => void {
  const lenis = new Lenis({ anchors: true, autoRaf: false });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  const ctx = gsap.context(() => {
    // Apparition des chapitres : seulement ce qui est encore sous la ligne de flottaison.
    gsap.utils.toArray<HTMLElement>(".cs-chapter__head, .cs-tools, .cs-sol, main li").forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      gsap.from(el, {
        y: 40,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
      });
    });
    // Le foyer de chaque scène glisse pendant qu'on la traverse.
    gsap.utils.toArray<HTMLElement>(".cs-stage").forEach((el) => {
      gsap.fromTo(
        el,
        { "--cs-hearth-x": "72%", "--cs-hearth-y": "8%" },
        {
          "--cs-hearth-x": "30%",
          "--cs-hearth-y": "60%",
          ease: "none",
          scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true },
        },
      );
    });
  });

  const stopCursor = finePointer ? startEmberCursor() : () => {};

  return () => {
    stopCursor();
    ctx.revert();
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}

/** Curseur braise : suit la souris, grossit sur les cartes d'outil avec « Ajouter » ou « Retirer ». Incline la carte. */
function startEmberCursor(): () => void {
  const dot = document.createElement("span");
  dot.className = "cs-ember-cursor";
  dot.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "cs-ember-label";
  label.setAttribute("aria-hidden", "true");
  label.style.opacity = "0";
  document.body.append(dot, label);
  const dx = gsap.quickTo(dot, "x", { duration: 0.25, ease: "power3" });
  const dy = gsap.quickTo(dot, "y", { duration: 0.25, ease: "power3" });
  const lx = gsap.quickTo(label, "x", { duration: 0.35, ease: "power3" });
  const ly = gsap.quickTo(label, "y", { duration: 0.35, ease: "power3" });

  let tilted: HTMLElement | null = null;
  const resetTilt = () => {
    if (tilted) gsap.to(tilted, { "--rx": "0deg", "--ry": "0deg", duration: 0.4 });
    tilted = null;
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    dot.style.opacity = "1";
    dx(e.clientX);
    dy(e.clientY);
    lx(e.clientX + 18);
    ly(e.clientY + 14);
    const card = (e.target as Element | null)?.closest<HTMLButtonElement>(".cs-tool");
    if (card) {
      label.textContent = card.getAttribute("aria-pressed") === "true" ? "Retirer" : "Ajouter";
      label.style.opacity = "1";
      dot.style.scale = "2.2";
      const item = card.closest<HTMLElement>(".cs-tools__item");
      if (item) {
        if (tilted !== item) resetTilt();
        tilted = item;
        const r = item.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(item, { "--ry": `${px * 8}deg`, "--rx": `${-py * 8}deg`, duration: 0.3 });
      }
    } else {
      label.style.opacity = "0";
      dot.style.scale = "1";
      resetTilt();
    }
  };
  const onLeave = () => {
    dot.style.opacity = "0";
    label.style.opacity = "0";
    resetTilt();
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  return () => {
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    dot.remove();
    label.remove();
  };
}
