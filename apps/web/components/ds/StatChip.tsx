import { cx } from "@/lib/cx";

export interface StatChipProps {
  /** Un chiffre vrai sur CyrSoftLab (durée, nombre d'étapes). Jamais un résultat client inventé. */
  value: string;
  unit?: string;
  label: string;
  onEmber?: boolean;
}

/** Puce de chiffre en pilule (design-system/project/components/StatChip). */
export function StatChip({ value, unit, label, onEmber = false }: StatChipProps) {
  return (
    <span className={cx("cs-stat", onEmber ? "cs-stat--on-ember" : "cs-glass")}>
      <span className="cs-stat__value">
        {value}
        {unit ? <em> {unit}</em> : null}
      </span>
      <span className="cs-stat__label">{label}</span>
    </span>
  );
}
