'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import SortRounded from '@mui/icons-material/SortRounded';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Help from '@/components/dashboard/DashboardHelp';
import './Catalog.scss';

const PAGE_SIZE = 12;
const uploads = (process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads').replace(/\/+$/, '');
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const attributed = [
  'Cada pago completado cuenta una vez si identifica un único modelo de interés. Por ejemplo, el modelo desde el que se abrió la oferta Premium.',
  'Each completed payment counts once if it identifies a single model of interest. For example, the model that led the buyer to the Premium offer.',
];
const inferred = [
  'Si el pago no identifica un modelo, usamos el primer enlace solicitado en las 24 horas siguientes como pista. Estos pagos se excluyen de las ventas e ingresos atribuidos.',
  'When a payment has no clear model, the first link requested within 24 hours is a clue. These payments are excluded from attributed sales and revenue.',
];
const blocked = [
  'Intentos de descarga rechazados por falta de un plan activo o por vencimiento. Una persona puede generar varios bloqueos.',
  'Download attempts blocked because the user has no plan or their plan expired. One person can trigger several blocks.',
];
const resultClicks = [
  'Clics en modelos desde los resultados de búsqueda. Una sola consulta puede generar varios clics.',
  'Clicks on models in search results. A single search can generate several clicks.',
];

const modelViews = {
  results: ['Resultados', 'Results', ['title', 'views', 'clicks', 'registrations', 'direct', 'usd']],
  activity: ['Intentos y enlaces', 'Attempts and links', ['title', 'impressions', 'views', 'clicks', 'blocked', 'offers', 'requests', 'opened']],
  sales: ['Compras e indicios', 'Purchases and clues', ['title', 'registrations', 'direct', 'buyers', 'inferred', 'usd', 'cop']],
};

const modelMetrics = {
  title: ['Modelo', 'Model',
    'Cada fila reúne la actividad de un modelo. Si está publicado, puedes abrir su ficha en otra pestaña.',
    'Each row shows activity for one model. Published models open in a new tab.'],
  views: ['Visitas', 'Visits',
    'Aperturas de la ficha o la vista previa. Una misma persona puede abrir el modelo varias veces.',
    'Opens of the model page or preview. One person can open the same model several times.'],
  clicks: ['Intentos de descarga', 'Download attempts',
    'Clics en Descargar, incluidos los que terminaron en un aviso para iniciar sesión o activar Premium.',
    'Clicks on Download, including attempts that prompted the visitor to sign in or activate Premium.'],
  registrations: ['Registros', 'Sign-ups',
    'Cuentas creadas en el período con un modelo identificado al registrarse. Cada cuenta suma una vez. Esta asociación no demuestra qué motivó el registro.',
    'Accounts created in this period with an identified model at sign-up. Each account counts once. This link does not prove why someone signed up.'],
  direct: ['Compras', 'Purchases', ...attributed],
  usd: ['Ingresos USD', 'Revenue USD',
    'Ingresos de compras atribuidas al modelo. Los pagos en USD conservan su importe. Para los demás se estima el equivalente a partir de pesos colombianos y la tasa de referencia.',
    'Revenue from purchases attributed to this model. USD payments use the original amount. Other payments are estimated from Colombian pesos at the reference exchange rate.'],
  impressions: ['Impresiones', 'Impressions',
    'Cuenta cuando se ve al menos media tarjeta durante 0,8 segundos o se hace clic en ella. Se omiten repeticiones en la misma sección durante 5 minutos.',
    'Counts when at least half the card is visible for 0.8 seconds or someone clicks it. Repeats in the same section are skipped for 5 minutes.'],
  blocked: ['Bloqueos', 'Blocks', ...blocked],
  offers: ['Clics en oferta', 'Offer clicks',
    'Clics que llevan a la página de suscripción desde el aviso de descarga de este modelo. Un clic no confirma una compra.',
    'Clicks that lead to the subscription page from this model’s download prompt. A click does not confirm a purchase.'],
  requests: ['Enlaces', 'Links issued',
    'Enlaces que el servidor autorizó y registró para este modelo. El navegador puede bloquear o cerrar la ventana después.',
    'Links authorized and recorded by the server for this model. The browser may then block or close the window.'],
  opened: ['Abiertos', 'Links opened',
    'El navegador informó que abrió el enlace. La medición empezó con esta actualización y no es retroactiva. Un cero indica que no se recibieron señales de apertura en el período.',
    'The browser reported opening the link. Tracking started with this update and is not retroactive. Zero means no opening signals were received in this period.'],
  inferred: ['Indicios', 'Inferred', ...inferred],
  buyers: ['Compradores', 'Buyers',
    'Cuentas distintas con ventas atribuidas a este modelo. Dos pagos de la misma cuenta suman un comprador.',
    'Distinct accounts with sales attributed to this model. Two payments from the same account count as one buyer.'],
  cop: ['Ingresos COP', 'Revenue COP',
    'Suma de los pagos atribuidos al modelo en pesos colombianos. Si falta la tasa de cambio del pago, se usa una estimación.',
    'Total payments attributed to the model in Colombian pesos. Missing exchange rates are estimated.'],
  unlinkedRegistrations: ['Registros sin modelo', 'Unlinked sign-ups',
    'Cuentas nuevas sin un modelo identificable al registrarse. Se muestran aparte para evitar asignarlas a una ficha por suposición.',
    'New accounts without an identifiable model at sign-up. These are kept separate to avoid guessing a model.'],
  unknown: ['Pagos sin modelo', 'Unmatched payments',
    'Pagos completados sin modelo identificado ni indicio. Un pago reciente puede pasar a indicios si se solicita un enlace en las primeras 24 horas.',
    'Completed payments without a model or a clue. A recent payment may become an inferred match if a link is requested within 24 hours.'],
};

function dollars(value, en) {
  return 'US$' + value.toLocaleString(en ? 'en-US' : 'es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ModelLink({ row, en }) {
  const [failed, setFailed] = useState(false);
  const title = (en && row.titleEn) || row.title || ('#' + row.id);
  const src = row.image && (/^https?:\/\//i.test(row.image) ? row.image :
    uploads + '/' + row.image.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^uploads\//, ''));
  const content = <>
    {src && !failed
      ? <Image width={42} height={42} unoptimized src={src} alt="" onError={() => setFailed(true)} />
      : <span className="ci-catalog-cover" aria-hidden="true">3D</span>}
    <span className="ci-catalog-title">{title}</span>
    {row.slug && <OpenInNewRounded aria-hidden="true" />}
  </>;
  return row.slug
    ? <a className="ci-catalog-link" href={(en ? '/en' : '') + '/asset/' + encodeURIComponent(row.slug)}
        target="_blank" rel="noreferrer" title={title}>{content}</a>
    : <span className="ci-catalog-link" title={title}>{content}</span>;
}

function CatalogTable({ data, en, demand }) {
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('');
  const [view, setView] = useState('results');
  const [order, setOrder] = useState({ key: '', desc: true });
  const [page, setPage] = useState(0);
  const t = (es, english) => en ? english : es;
  const locale = en ? 'en-US' : 'es-CO';
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format;
  const filters = demand ? [
    ['empty', t('Sin resultados', 'No results'),
      'Términos que devolvieron cero modelos al menos una vez, aunque en otras búsquedas sí hubiera resultados.',
      'Terms that returned zero models at least once, even if other searches found matches.'],
    ...(data.totals.previous ? [['change', t('En crecimiento', 'Growing'),
      'Términos con más consultas que en el período anterior. Se ordenan por el número de consultas adicionales.',
      'Terms searched more often than in the previous period, ranked by the number of additional searches.']] : []),
    ['idle', t('Sin clics', 'No clicks'),
      'Términos que mostraron resultados al menos una vez y no recibieron ningún clic en el período.',
      'Terms that returned results at least once but received no clicks during the period.'],
  ] : [
    ['registrations', t('Con registros', 'With sign-ups'),
      'Modelos vinculados al registro de al menos una cuenta nueva en el período.',
      'Models linked to at least one new account in the period.'],
    ['unpaid', t('Registros sin compra', 'Sign-ups without purchases'),
      'Modelos con registros y ninguna compra atribuida en el período. La misma cuenta pudo comprar desde otro modelo.',
      'Models with sign-ups but no attributed purchases in the period. The same account might have purchased from another model.'],
    ['direct', t('Con compras', 'With purchases'),
      'Modelos asociados directamente a uno o más pagos. Los indicios por sí solos no activan este filtro.',
      'Models directly linked to at least one payment. Inferred matches alone do not qualify.'],
    ['inferred', t('Con indicios', 'With clues'),
      'Modelos cuyo enlace fue el primero que se pidió en las 24 horas posteriores a un pago sin modelo identificado.',
      'Models whose link was requested first within 24 hours of a payment with no clear model.'],
    ['blocked', t('Bloqueos sin compra', 'Blocks without purchases'),
      'Modelos con bloqueos Premium y cero ventas atribuidas en el período. Puede haber pagos con indicios.',
      'Models with Premium blocks and zero attributed sales in this period. They may still have inferred matches.'],
  ];
  const columns = demand ? [
    ['term', t('Búsqueda', 'Search term'),
      'Texto buscado, agrupado sin distinguir mayúsculas ni tildes. Ábrelo para ver qué ofrece el catálogo hoy.',
      'Search text grouped without regard to case or accents. Open it to see what the catalog offers today.'],
    ['searches', t('Consultas', 'Searches'),
      'Veces que se buscó este término, incluidas las repeticiones. La barra compara su volumen con el máximo de la lista filtrada.',
      'Times this term was searched, including repeats. The bar compares its volume with the highest count in the filtered list.'],
    ['previous', t('Anterior', 'Previous'),
      'Consultas del mismo término durante los días inmediatamente anteriores al período seleccionado, con igual duración.',
      'Searches for this term during the same number of days immediately before the selected period.'],
    ['change', t('Cambio', 'Change'),
      'Consultas actuales menos las anteriores. Pasar de 5 a 8 da +3. El guion indica que faltan consultas previas para comparar.',
      'Current searches minus previous searches. Going from 5 to 8 gives +3. A dash means there are no previous searches to compare.'],
    ['empty', t('Sin resultados', 'No results'),
      'Veces que esta búsqueda devolvió cero modelos en el momento de la consulta. El catálogo puede haber cambiado desde entonces.',
      'Times this search returned zero models when it ran. The catalog may have changed since then.'],
    ['clicks', t('Clics', 'Clicks'), ...resultClicks],
  ] : modelViews[view][2].map(key => {
    const [es, english, ...help] = modelMetrics[key];
    return [key, t(es, english), ...help];
  });
  const filterKey = mode === 'unpaid' ? 'registrations' : mode;
  const rows = useMemo(() => {
    const q = normalize(search);
    const result = data.rows.filter(row => {
      if ((mode === 'blocked' || mode === 'unpaid') && row.direct !== 0) return false;
      if (mode === 'idle' ? row.clicks || row.empty === row.searches : filterKey && !(row[filterKey] > 0)) return false;
      return !q || normalize(demand ? row.term : [row.title, row.titleEn, row.id].join(' ')).includes(q);
    });
    if (order.key) {
      const get = row => order.key === 'title' ? ((en && row.titleEn) || row.title || '') : row[order.key];
      result.sort((a, b) => {
        const x = get(a), y = get(b);
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        return (order.desc ? -1 : 1) * (typeof x === 'string' ? x.localeCompare(y, locale) : x - y);
      });
    }
    return result;
  }, [data, demand, en, filterKey, locale, mode, order, search]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const start = current * PAGE_SIZE;
  const volumeKey = demand ? 'searches' : view === 'activity' ? 'requests' : 'views';
  const maxCount = Math.max(1, ...rows.map(row => row[volumeKey] || 0));
  const placeholder = demand ? t('Buscar término', 'Find a term') : t('Buscar por nombre o ID', 'Find by name or ID');
  const heading = demand ? t('Demanda por búsqueda', 'Demand by search term') : t('Rendimiento por modelo', 'Model performance');
  const extraMetrics = view === 'activity'
    ? ['blocked', 'requests', 'opened']
    : ['unlinkedRegistrations', 'inferred', 'unknown', ...(view === 'sales' ? ['cop'] : ['blocked'])];

  function chooseView(key) {
    setView(key);
    if (order.key && !modelViews[key][2].includes(order.key)) {
      setOrder({ key: '', desc: true });
      setPage(0);
    }
  }

  function chooseFilter(key) {
    const sortKey = key === 'idle' ? 'searches' : key === 'unpaid' ? 'registrations' : key;
    if (!demand && key && !modelViews[view][2].includes(sortKey)) {
      setView(key === 'blocked' ? 'activity' : key === 'inferred' ? 'sales' : 'results');
    }
    setMode(key);
    setOrder({ key: sortKey, desc: true });
    setPage(0);
  }

  function renderCell(key, row) {
    const value = row[key];
    if (key === 'title') return <ModelLink row={row} en={en} />;
    if (key === 'term') return (
      <a className="ci-catalog-link" href={(en ? '/en' : '') + '/search?q=' + encodeURIComponent(row.term)}
        target="_blank" rel="noreferrer">{row.term} <OpenInNewRounded aria-hidden="true" /></a>
    );
    if (key === 'change') {
      if (!data.totals.previous) return <span className="ci-muted">—</span>;
      return <span className={value > 0 ? 'ci-catalog-good' : 'ci-muted'}>{value > 0 ? '+' : ''}{format(value)}</span>;
    }
    if (value == null) return <span className="ci-muted">—</span>;
    if (key === 'usd') return <span className={value ? 'ci-catalog-good' : 'ci-muted'}>{dollars(value, en)}</span>;
    if (key === volumeKey) return (
      <div className="ci-catalog-volume" style={{ '--volume': (100 * value / maxCount) + '%' }}>{format(value)}</div>
    );
    if (!value) return <span className="ci-muted">0</span>;
    const tone = key === 'registrations' ? 'ci-catalog-registered' :
      ['cop', 'direct'].includes(key) ? 'ci-catalog-good' :
      ['blocked', 'empty', 'inferred'].includes(key) ? 'ci-catalog-watch' : '';
    return <span className={tone}>{format(value)}</span>;
  }

  return <section className={demand ? 'ci-panel ci-catalog' : 'ci-panel ci-catalog ci-models'}>
    <div className="ci-head">
      <h2>{heading} <Help label={heading}
        es="La búsqueda y los filtros se aplican solo a las filas disponibles en esta tabla. Los indicadores de arriba mantienen los totales del período."
        en="Search and filters apply only to the rows available in this table. The figures above keep their full-period totals." /></h2>
      {!demand && <div className="ci-switch" role="group" aria-label={t('Vista de modelos', 'Model view')}>
        {Object.entries(modelViews).map(([key, [es, english]]) =>
          <button key={key} type="button" aria-pressed={view === key} onClick={() => chooseView(key)}>
            {t(es, english)}
          </button>
        )}
      </div>}
      <input type="search" className="ci-input" value={search} aria-label={placeholder} placeholder={placeholder}
        onChange={e => { setSearch(e.target.value); setPage(0); }} />
    </div>
    {!demand && <div className="ci-models-totals">
      <span>{t('Totales del período', 'Period totals')}</span>
      {extraMetrics.map(key => {
        const [name, nameEn, es, english] = modelMetrics[key];
        const label = t(name, nameEn);
        return <span key={key}>{label}
          <strong>{data.totals[key] == null ? '—' : format(data.totals[key])}</strong>
          <Help label={label} es={es} en={english} />
        </span>;
      })}
      {data.count > data.rows.length && <span>{t('Tabla con los primeros ', 'Table showing the top ')}
        {format(data.rows.length)} {t('de', 'of')} {format(data.count)} {t('modelos', 'models')}</span>}
    </div>}
    <div className="ci-catalog-filters">
      {[[ '', t('Todos', 'All') ], ...filters].map(([key, label, es, english]) =>
        <span className="ci-catalog-filter" key={key}>
          <button type="button" className="ci-btn" aria-pressed={mode === key}
            disabled={['registrations', 'unpaid'].includes(key) && data.totals.registrations == null}
            onClick={() => chooseFilter(key)}>{label}</button>
          {es && <Help label={label} es={es} en={english} />}
        </span>
      )}
    </div>
    <p className="ci-muted ci-catalog-help">{demand
      ? t('El cambio es la diferencia de consultas frente al período anterior. Abre un término para revisar la oferta actual.',
          'Change compares search counts with the previous period. Open a term to check the current catalog.')
      : view === 'activity'
        ? t('El servidor ya registraba enlaces antes de medir intentos el 29 de diciembre de 2026. Las aperturas se miden desde el 30 de diciembre de 2026. MEGA no confirma si el archivo se descargó por completo.',
            'The server tracked links before we started measuring attempts on December 29, 2026. Opens are tracked from December 30, 2026. MEGA does not confirm whether a download finished.')
        : view === 'sales'
          ? t('Los indicios son las primeras solicitudes de enlace en las 24 horas posteriores a pagos sin modelo. Se excluyen de compras e ingresos atribuidos.',
              'Inferred matches are first link requests within 24 hours of payments with no recorded model. They are excluded from attributed purchases and revenue.')
          : t('Cada cuenta nueva se cuenta una vez con el modelo identificado al registrarse. Los registros y las compras de una fila pueden ser de personas distintas.',
              'Each new account counts once for the model identified at sign-up. Sign-ups and purchases on the same row may come from different people.')}</p>
    {rows.length ? <>
      <div className="ci-table-wrap">
        <table className="ci-table">
          <thead><tr>{columns.map(([key, label, es, english]) =>
            <th key={key} scope="col" aria-sort={order.key === key ? (order.desc ? 'descending' : 'ascending') : 'none'}>
              <button className="ci-catalog-sort" type="button" onClick={() => {
                setOrder({ key, desc: key === order.key ? !order.desc : !['term', 'title'].includes(key) });
                setPage(0);
              }}>{label} {order.key === key ? (order.desc ? '↓' : '↑') : <SortRounded aria-hidden="true" />}</button>
              <Help label={label} es={es} en={english} />
            </th>
          )}</tr></thead>
          <tbody>{rows.slice(start, start + PAGE_SIZE).map(row =>
            <tr key={row.id ?? row.term}>{columns.map(([key, label]) => <td key={key}>
              {!demand && key !== 'title' && <span className="ci-mobile-metric" aria-hidden="true">{label}</span>}
              {renderCell(key, row)}
            </td>)}</tr>
          )}</tbody>
        </table>
      </div>
      <div className="ci-catalog-pages">
        <span aria-live="polite">{format(start + 1)}–{format(Math.min(rows.length, start + PAGE_SIZE))} / {format(rows.length)}</span>
        <button type="button" className="ci-btn" aria-label={t('Anterior', 'Previous')}
          disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeftRounded /></button>
        <button type="button" className="ci-btn" aria-label={t('Siguiente', 'Next')}
          disabled={current + 1 === pageCount} onClick={() => setPage(current + 1)}><ChevronRightRounded /></button>
      </div>
    </> : <div className="ci-empty">{!data.rows.length ? t('Sin actividad en este período.', 'No activity this period.')
      : t('Sin coincidencias para estos filtros.', 'No matches for these filters.')}</div>}
    <p className="ci-muted">{demand
      ? t('Incluye búsquedas recientes y archivadas. Los períodos anteriores a la captura pueden estar incompletos. Se ocultan términos potencialmente sensibles.',
          'Includes live and archived searches. Early periods can have partial coverage. Potentially sensitive terms are hidden.')
      : t('Los ingresos suman compras atribuidas. Se conserva el importe de los pagos en USD y se estima el equivalente de los demás desde COP. Un guion indica que falta el dato.',
          'Revenue includes attributed purchases. USD payments retain their original amount. Other payments are estimated from COP. A dash means data is unavailable.')}</p>
    {!demand && <p className="ci-muted">{t('Las interacciones y la atribución por modelo se registran desde el 29 de diciembre de 2026. Los eventos del navegador se conservan 120 días.',
      'Model interactions and attribution started on December 29, 2026. Browser events are retained for 120 days.')}</p>}
    {(data.partial || (demand && data.count > data.rows.length)) && <p className="ci-catalog-watch">
      {t('Vista limitada a los principales resultados del período.', 'Limited to top results for this period.')}
      {data.partial && t(' Totales parciales por volumen.', ' Partial totals due to volume.')}
    </p>}
  </section>;
}

export default function Catalog({ data, tab, en }) {
  const t = (es, english) => en ? english : es;
  const demand = tab === 'demand';
  const total = data.totals;
  const topicsLabel = t('Temas con más clics', 'Most clicked topics');
  const metrics = demand ? [
    [t('Consultas', 'Searches'), total.searches,
      'Todas las búsquedas del período, incluidas las repetidas y las que se ocultan en la tabla por privacidad.',
      'All searches during the period, including repeats and terms hidden from the table for privacy.'],
    [t('Consultas sin resultados', 'Zero-result searches'), total.empty,
      'Búsquedas que devolvieron cero modelos. Si alguien repite tres veces una búsqueda sin resultados, se cuentan tres consultas.',
      'Searches that returned zero models. Running the same unsuccessful search three times counts as three searches.'],
    [t('Clics en resultados', 'Result clicks'), total.clicks, ...resultClicks],
    [t('Consultas del período anterior', 'Previous period searches'), total.previous,
      'Total de búsquedas en el intervalo anterior de igual duración. Si eliges 7 días, se compara con los 7 días previos.',
      'Total searches in the preceding period of equal length. Selecting 7 days compares them with the prior 7 days.'],
  ] : modelViews.results[2].slice(1).map(key => {
    const [es, english, ...help] = modelMetrics[key];
    return [t(es, english), total[key], ...help, key];
  });
  return <div className="ci-stack">
    <div className="ci-kpis">{metrics.map(([label, value, es, english, key]) =>
      <div key={label} className="ci-kpi" data-metric={key}><span>{label} <Help label={label} es={es} en={english} /></span>
        <strong>{value == null ? '—' : key === 'usd' ? dollars(value, en) : value.toLocaleString(en ? 'en-US' : 'es-CO')}</strong>
      </div>
    )}</div>
    {demand && !!data.topics?.length && <section className="ci-panel ci-catalog">
      <h2>{topicsLabel} <Help label={topicsLabel}
        es="Se muestran hasta 8 etiquetas de modelos publicados. Si un modelo tiene dos etiquetas, cada clic suma uno a ambas."
        en="Shows up to 8 tags from published models. If a model has two tags, each click adds one to both." /></h2>
      <div className="ci-catalog-topics">
        {data.topics.map(topic => (
          <a key={topic.slug} className="ci-catalog-topic" href={(en ? '/en' : '') + '/search?tags=' + encodeURIComponent(topic.slug)}
            target="_blank" rel="noreferrer">
            <span>{en && topic.nameEn || topic.name}</span><strong>{topic.clicks}</strong>
          </a>
        ))}
      </div>
      <p className="ci-muted">{t('Etiquetas de hasta 500 modelos con más clics en el historial de búsquedas disponible. Un clic puede pertenecer a varios temas.',
        'Tags from up to 500 most clicked models in retained search history. A click can count toward several topics.')}</p>
    </section>}
    <CatalogTable key={tab} data={data} demand={demand} en={en} />
  </div>;
}
