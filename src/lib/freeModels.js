// Regalos del día que se enseñan en /modelos-3d-gratis y /en/free-3d-models.

const PAGE_SIZE = 33;
const REVALIDATE_SECONDS = 300;

function apiBase() {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3001').replace(/\/$/, '');
}

/** Fecha local "YYYY-MM-DD", igual que la calcula el backend para los regalos. */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function request(options) {
  // `day` no filtra nada: cambia la clave de caché, así al pasar la medianoche
  // nunca se sirve la lista del día anterior.
  const url = `${apiBase()}/api/assets/search?plan=free&pageIndex=0&pageSize=${PAGE_SIZE}&day=${today()}`;
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`assets/search respondió ${res.status}`);
  const data = await res.json();
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: Number.isFinite(data?.total) ? data.total : 100,
  };
}

/** Primeros regalos de hoy y total del día. Si el backend falla, lista vacía. */
export async function fetchFreeModels() {
  try {
    const cached = await request({ next: { revalidate: REVALIDATE_SECONDS } });
    // Justo tras la medianoche puede no haber regalos aún: esa respuesta vacía no vale.
    return cached.items.length ? cached : await request({ cache: 'no-store' });
  } catch (e) {
    console.error('[modelos gratis] no se pudo cargar la lista:', e?.message || e);
    return { items: [], total: 100 };
  }
}
