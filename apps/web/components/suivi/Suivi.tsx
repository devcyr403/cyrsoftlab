import { getSite } from "@/lib/site-data";
import { SuiviClient } from "./SuiviClient";

/** Lit les intégrations actives (admin, rubrique Suivi marketing). Sans intégration : rien, ni bandeau ni balise. */
export async function Suivi() {
  const { parametres } = await getSite();
  if (Object.keys(parametres.suivi).length === 0) return null;
  return <SuiviClient config={parametres.suivi} />;
}
