import { chargerEffets } from "@/lib/effets/serveur";
import { EffetsSaisonniersClient } from "./EffetsSaisonniersClient";

/** Lit les effets actifs dans l'API (mis en cache une minute) et les passe au composant client. */
export async function EffetsSaisonniers() {
  const effets = await chargerEffets();
  if (effets.length === 0) return null;
  return <EffetsSaisonniersClient effets={effets} />;
}
