import { headers } from "next/headers";
import FreebiesMagnet from "./FreebiesMagnet";
import { buildNoindexMetadata } from "../noindexRouteMetadata";

// Vista de prueba del minijuego con el centro anclado; convive con /freebies.
export async function generateMetadata() {
  let isEn = false;
  try {
    const h = await headers();
    isEn = h.get("x-lang") === "en";
  } catch {}

  const title = isEn
    ? "Daily Gifts Minigame | STL Gratis"
    : "Minijuego de Regalos del Día | STL Gratis";

  return buildNoindexMetadata(isEn ? "/en/freebies-iman" : "/freebies-iman", title);
}

export default function Page() {
  return <FreebiesMagnet />;
}
