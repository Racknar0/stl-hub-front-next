import { headers } from "next/headers";
import Suscripcion from "./Suscripcion";
import { assetReturnTo } from "@/helpers/authReturn.mjs";


export async function generateMetadata() {
  let isEn = false;
  try {
    const h = await headers();
    isEn = h.get("x-lang") === "en";
  } catch {}

  const title = isEn
    ? "Plans & pricing for premium STL | MEGA downloads – STL HUB"
    : "Planes y precios STL premium | Descargas vía MEGA – STL HUB";

  const description = isEn
    ? "Compare Premium plans for 30, 90, 180 or 365 days and download STL models via MEGA. One-time payment, no automatic renewal."
    : "Compara los planes Premium de 30, 90, 180 o 365 días y descarga modelos STL por MEGA. Pago único sin renovación automática.";

  const canonicalPath = isEn ? "/en/suscripcion" : "/suscripcion";

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages: {
        "es-ES": "/suscripcion",
        "en-US": "/en/suscripcion",
        "x-default": "/suscripcion",
      },
    },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      type: "website",
      images: ["/nuevo_horizontal.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    // si fuera checkout/portal (no indexable), cambia a:
    // robots: { index: false, follow: false },
  };
}

export default async function Page({ searchParams }) {
  const params = await searchParams;
  const assetPath = assetReturnTo(params?.returnTo);
  const plan = typeof params?.plan === 'string' ? params.plan : undefined;
  return <Suscripcion key={JSON.stringify([assetPath, plan])} assetPath={assetPath} initialPlanId={plan} />;
}
