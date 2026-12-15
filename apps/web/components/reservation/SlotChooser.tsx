"use client";

import { useEffect, useMemo, useState } from "react";
import { SlotPicker } from "@/components/ds";
import type { Slot } from "@/lib/api";
import { dayKey, longDay, shortDay, time, timezoneLabel, todayPlus } from "@/lib/dates";

export interface SlotChooserProps {
  /** Charge les créneaux libres à partir d'une date (AAAA-MM-JJ) sur n jours. */
  load: (from: string, days: number) => Promise<Slot[]>;
  selected: string | null;
  onSelect: (slot: Slot) => void;
  /** Change pour forcer un rechargement (créneau pris entre-temps). */
  reloadKey?: number;
}

/** Jours qui ont des créneaux libres, puis les heures du jour choisi. Période réservable : 21 jours. */
export function SlotChooser({ load, selected, onSelect, reloadKey = 0 }: SlotChooserProps) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState("");
  const [day, setDay] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // Deux appels de 14 jours couvrent les 21 jours réservables.
    Promise.all([load(todayPlus(0), 14), load(todayPlus(14), 14)])
      .then(([a, b]) => {
        if (!alive) return;
        const seen = new Set<string>();
        const all = [...a, ...b].filter((s) => (seen.has(s.start) ? false : (seen.add(s.start), true)));
        setSlots(all);
        setError("");
      })
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [load, reloadKey]);

  const days = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const s of slots ?? []) {
      const key = dayKey(s.start);
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [slots]);

  const current = days.find(([key]) => key === day) ?? days[0];

  if (error) {
    return (
      <p role="alert" className="body m-0 text-danger">
        {error}
      </p>
    );
  }
  if (!slots) {
    return (
      <p className="body m-0 text-ink-muted" role="status">
        Chargement des créneaux…
      </p>
    );
  }
  if (!current) {
    return (
      <p className="body m-0 text-ink-muted" role="status">
        Aucun créneau libre dans les trois prochaines semaines pour ce format. Essayez un autre format ou écrivez-nous.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Jour" className="flex flex-wrap gap-2">
        {days.map(([key, list]) => (
          <button
            key={key}
            type="button"
            className="cs-slot cs-focusable font-sans font-semibold"
            aria-pressed={key === current[0]}
            onClick={() => setDay(key)}
          >
            {shortDay(list[0].start)}
          </button>
        ))}
      </div>
      <SlotPicker
        day={longDay(current[1][0].start)}
        timezone={timezoneLabel(current[1][0].start)}
        slots={current[1].map((s) => ({ id: s.start, time: time(s.start) }))}
        selected={selected}
        onSelect={(id) => {
          const slot = current[1].find((s) => s.start === id);
          if (slot) onSelect(slot);
        }}
      />
    </div>
  );
}
