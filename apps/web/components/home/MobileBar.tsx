"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ds";

/**
 * Barre d'action collante sur mobile. Masquée dans l'ouverture, l'atelier (qui a son propre dock)
 * et la conclusion, pour ne jamais doubler un appel déjà visible.
 */
export function MobileBar({ label }: { label: string }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const ids = ["top", "etabli", "conclusion"];
    const targets = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    const visible = new Set<string>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target.id);
        else visible.delete(e.target.id);
      }
      setHidden(visible.size > 0);
    });
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);
  if (hidden) return null;
  return (
    <div className="cs-mobilebar cs-glass">
      <Button href="/reserver" size="sm" arrow>
        {label}
      </Button>
    </div>
  );
}
