import type { ReactNode } from "react";

export interface ThemeToggleProps {
  /** Mode affiché. Sans value, le composant lit data-theme sur <html>. */
  value?: "jour" | "nuit";
  /** Sans onChange, le composant pose data-theme sur <html> et retient le choix (localStorage « cs-theme »). */
  onChange?: (mode: "jour" | "nuit") => void;
}

export interface ButtonProps {
  /** pill = action principale (une par écran) ; ember = action de marque ; glass = secondaire sur dégradé ; ghost = lien souligné orange. */
  variant?: "pill" | "ember" | "glass" | "ghost";
  size?: "md" | "sm";
  /** Ajoute une flèche qui avance au survol. Pour les actions qui font progresser le récit. */
  arrow?: boolean;
  href?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}

export interface TagProps {
  /** demo = contenu de démonstration, obligatoire sur tout exemple qui n'est pas un vrai projet ; live = fonctionne réellement ; step = numéro d'étape. */
  kind?: "default" | "demo" | "live" | "step";
  /** Sur un fond gradient-ember. */
  onEmber?: boolean;
  children?: ReactNode;
}

export interface StatChipProps {
  /** Un chiffre vrai sur CyrSoftLab (durée, nombre d'étapes). Jamais un résultat client inventé. */
  value: string;
  unit?: string;
  label: string;
  onEmber?: boolean;
}

export interface SolutionCardProps {
  sector: string;
  /** 2 à 4 mots, affichés inclinés. */
  title: string;
  benefit: string;
  stats?: { value: string; unit?: string; label: string }[];
  action?: string;
  onAction?: () => void;
  demo?: boolean;
}

export interface FieldProps {
  label: string;
  type?: string;
  placeholder?: string;
  help?: string;
  /** Message d'erreur : remplace l'aide, préfixé « Erreur : ». */
  error?: string;
  value?: string;
  defaultValue?: string;
  autoComplete?: string;
  id?: string;
  onChange?: (e: any) => void;
}

export interface OtpInputProps {
  /** Nombre de chiffres, 6 par défaut. */
  length?: number;
  label?: string;
  defaultValue?: string;
  onComplete?: (code: string) => void;
}

export interface ToolCardProps {
  title: string;
  /** Le bénéfice client, en une phrase. Pas de nom de technologie. */
  benefit: string;
  /** Ce que l'outil ajoute au prototype vivant (« Paiement mobile »). */
  adds?: string;
  active?: boolean;
  demo?: boolean;
  onClick?: () => void;
}

export interface StepperProps {
  steps: string[];
  /** Index de l'étape en cours (0 = première). */
  current?: number;
}

export interface AssistantMessageProps {
  from?: "assistant" | "visitor";
  name?: string;
  /** Réponses rapides proposées sous le message. */
  choices?: string[];
  onChoose?: (choice: string) => void;
  children: ReactNode;
}

export interface SlotPickerProps {
  day?: string;
  slots: (string | { time: string; taken?: boolean })[];
  selected?: string;
  /** Fuseau affiché, ex. « Lomé (GMT) ». */
  timezone?: string;
  onSelect?: (time: string) => void;
}
