"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_SECTOR, type Sector, type SectorId, SECTORS, type Tool } from "@/lib/content/etabli";

/** Clé localStorage du plan : reprise à la réservation (lot 3). */
export const PLAN_STORAGE_KEY = "cs-plan";

interface StoredPlan {
  sector: SectorId;
  active: Record<SectorId, string[]>;
}

const INITIAL: StoredPlan = {
  sector: DEFAULT_SECTOR,
  // Premier outil déjà posé, comme dans la maquette : le téléphone n'est jamais vide.
  active: { restaurant: ["pay"], boutique: [], events: [] },
};

/** Textes de l'aperçu du plan, modifiables dans l'admin (rubrique Accueil · Établi). */
export interface PlanLibelles {
  planVide: string;
  prochaineEtape: string;
}

interface PlanValue {
  sectors: Sector[];
  libelles: PlanLibelles;
  sector: Sector;
  activeIds: string[];
  activeTools: Tool[];
  /** Ouverture du téléphone pliable, de 0 (replié) à 1 (déplié). */
  openness: number;
  setSector: (id: SectorId) => void;
  toggleTool: (id: string) => boolean;
}

const PlanContext = createContext<PlanValue | null>(null);

function readStored(): StoredPlan | null {
  try {
    const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<StoredPlan>;
    if (!data.sector || !SECTORS.some((s) => s.id === data.sector) || !data.active) return null;
    const active = { ...INITIAL.active };
    for (const s of SECTORS) {
      const ids = data.active[s.id];
      if (Array.isArray(ids)) active[s.id] = ids.filter((id) => s.tools.some((t) => t.id === id));
    }
    return { sector: data.sector, active };
  } catch {
    return null;
  }
}

function pick(sectors: Sector[], id: SectorId): Sector {
  return sectors.find((s) => s.id === id) ?? sectors[0]!;
}

/** Plan enregistré dans l'établi, pour la réservation : null si le visiteur n'a rien préparé. */
export function readStoredPlan(sectors: Sector[] = SECTORS): { sector: Sector; tools: Tool[] } | null {
  const stored = readStored();
  if (!stored) return null;
  const sector = pick(sectors, stored.sector);
  const ids = stored.active[stored.sector];
  return { sector, tools: sector.tools.filter((t) => ids.includes(t.id)) };
}

const LIBELLES: PlanLibelles = {
  planVide: "Ajoutez des outils depuis l’établi : ils apparaissent ici.",
  prochaineEtape: "Un échange avec l’équipe, à votre rythme",
};

/** `sectors` et `libelles` : textes de l'admin, passés par la page (mêmes identifiants que lib/content/etabli). */
export function PlanProvider({
  children,
  sectors = SECTORS,
  libelles = LIBELLES,
}: {
  children: ReactNode;
  sectors?: Sector[];
  libelles?: PlanLibelles;
}) {
  const [plan, setPlan] = useState<StoredPlan>(INITIAL);
  const [loaded, setLoaded] = useState(false);

  // Le plan enregistré n'existe que dans le navigateur : lu après l'hydratation.
  useEffect(() => {
    const stored = readStored();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronisation unique avec localStorage
    if (stored) setPlan(stored);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
    } catch {
      // Stockage indisponible : le plan vaut pour la page en cours.
    }
  }, [plan, loaded]);

  const setSector = useCallback((id: SectorId) => setPlan((p) => ({ ...p, sector: id })), []);

  const toggleTool = useCallback(
    (id: string) => {
      const cur = plan.active[plan.sector];
      const on = !cur.includes(id);
      setPlan((p) => {
        const list = p.active[p.sector];
        const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
        return { ...p, active: { ...p.active, [p.sector]: next } };
      });
      return on;
    },
    [plan],
  );

  const value = useMemo<PlanValue>(() => {
    const sector = pick(sectors, plan.sector);
    const activeIds = plan.active[plan.sector];
    const activeTools = sector.tools.filter((t) => activeIds.includes(t.id));
    return {
      sectors,
      libelles,
      sector,
      activeIds,
      activeTools,
      openness: Math.min(activeTools.length, 3) / 3,
      setSector,
      toggleTool,
    };
  }, [plan, setSector, toggleTool, sectors, libelles]);

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan(): PlanValue {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error("usePlan doit être utilisé dans <PlanProvider>.");
  return ctx;
}
