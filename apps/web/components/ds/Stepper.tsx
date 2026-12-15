import { cx } from "@/lib/cx";

export interface StepperProps {
  steps: string[];
  /** Index de l'étape en cours (0 = première). */
  current?: number;
  label?: string;
}

/** Ligne de fabrication : les étapes d'un parcours (design-system/project/components/Stepper). */
export function Stepper({ steps, current = 0, label }: StepperProps) {
  return (
    <ol className="cs-steps" aria-label={label}>
      {steps.map((name, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        const suffix = state === "done" ? " · fait" : state === "current" ? " · en cours" : "";
        return (
          <li key={name} className={cx("cs-step", `cs-step--${state}`)} aria-current={state === "current" ? "step" : undefined}>
            <span className="cs-step__bar" aria-hidden="true" />
            <span className="cs-step__num">{String(i + 1).padStart(2, "0") + suffix}</span>
            <span className="cs-step__name">{name}</span>
          </li>
        );
      })}
    </ol>
  );
}
