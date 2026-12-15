"use client";

export interface SlotOption {
  /** Identifiant (date ISO du début). */
  id: string;
  /** Heure affichée, ex. « 10:30 ». */
  time: string;
  taken?: boolean;
}

export interface SlotPickerProps {
  day?: string;
  slots: SlotOption[];
  /** Toujours afficher le fuseau des heures. */
  timezone: string;
  selected?: string | null;
  onSelect: (id: string) => void;
}

/** Choix d'un créneau (design-system/project/components/SlotPicker). */
export function SlotPicker({ day, slots, timezone, selected, onSelect }: SlotPickerProps) {
  return (
    <div className="cs-slots">
      {day ? <span className="cs-slots__day">{day}</span> : null}
      <div className="cs-slots__grid" role="group" aria-label="Créneaux disponibles">
        {slots.map((s) => (
          <button
            key={s.id}
            type="button"
            className="cs-slot cs-focusable"
            disabled={s.taken}
            aria-pressed={selected === s.id}
            aria-label={s.taken ? `${s.time}, complet` : s.time}
            onClick={() => onSelect(s.id)}
          >
            {s.time}
          </button>
        ))}
      </div>
      <span className="cs-slots__tz">Heures affichées : {timezone}</span>
    </div>
  );
}
