"use client";

import { Button, type ButtonProps } from "@/components/ds";
import { openAssistant } from "@/lib/assistant";

/** Bouton « Parler à l'assistant » des pages : ouvre le panneau. */
export function AssistantButton(props: Omit<ButtonProps, "href" | "onClick" | "type">) {
  return <Button {...props} onClick={() => openAssistant()} />;
}
