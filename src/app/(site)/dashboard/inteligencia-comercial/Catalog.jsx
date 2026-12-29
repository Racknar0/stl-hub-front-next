'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import SortRounded from '@mui/icons-material/SortRounded';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import './Catalog.scss';

const PAGE_SIZE = 12;
const uploads = (process.env.NEXT_PUBLIC_UPLOADS_BASE || '/uploads').replace(/\/+$/, '');
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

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
  const [order, setOrder] = useState({ key: '', desc: true });
  const [page, setPage] = useState(0);
  const t = (es, english) => en ? english : es;
  const locale = en ? 'en-US' : 'es-CO';
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format;
  const filters = demand ? [
    ['empty', t('Sin resultados', 'No results')],
    ...(data.totals.previous ? [['change', t('En crecimiento', 'Growing')]] : []),
    ['idle', t('Sin clics', 'No clicks')],
  ] : [
    ['direct', t('Con venta atribuida', 'Attributed sales')],
    ['inferred', t('Primera descarga', 'First request')],
    ['blocked', t('Bloqueos sin venta atribuida', 'Blocks without attributed sales')],
  ];
  const columns = demand ? [
    ['term', t('Búsqueda', 'Search term')], ['searches', t('Consultas', 'Searches')],
    ['previous', t('Anterior', 'Previous')], ['change', t('Cambio', 'Change')],
    ['empty', t('Sin resultados', 'No results')], ['clicks', t('Clics', 'Clicks')],
  ] : [
    ['title', t('Modelo', 'Model')], ['impressions', t('Impresiones', 'Impressions')], ['views', t('Aperturas', 'Views')],
    ['clicks', t('Intentos', 'Clicks')], ['blocked', t('Bloqueos', 'Blocks')],
    ['offers', t('Clics en oferta', 'Offer clicks')], ['requests', t('Enlaces', 'Links')],
    ['inferred', t('Indicios', 'Inferred')], ['buyers', t('Compradores', 'Buyers')],
    ['direct', t('Ventas', 'Sales')], ['cop', t('Ingresos COP', 'Revenue COP')],
  ];
  const rows = useMemo(() => {
    const q = normalize(search);
    const result = data.rows.filter(row => {
      if (mode === 'blocked' && row.direct) return false;
      if (mode === 'idle' ? row.clicks || row.empty === row.searches : mode && !(row[mode] > 0)) return false;
      return !q || normalize(demand ? row.term : [row.title, row.titleEn, row.id].join(' ')).includes(q);
    });
    if (order.key) {
      const get = row => order.key === 'title' ? ((en && row.titleEn) || row.title || '') : row[order.key];
      result.sort((a, b) => {
        const x = get(a), y = get(b);
        return (order.desc ? -1 : 1) * (typeof x === 'string' ? x.localeCompare(y, locale) : x - y);
      });
    }
    return result;
  }, [data, demand, en, locale, mode, order, search]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const start = current * PAGE_SIZE;
  const maxCount = Math.max(1, ...rows.map(row => demand ? row.searches : row.requests));
  const placeholder = demand ? t('Buscar término', 'Find a term') : t('Buscar por nombre o ID', 'Find by name or ID');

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
    if (key === 'searches' || key === 'requests') return (
      <div className="ci-catalog-volume" style={{ '--volume': (100 * value / maxCount) + '%' }}>{format(value)}</div>
    );
    if (!value) return <span className="ci-muted">{key === 'cop' ? '—' : '0'}</span>;
    const tone = ['cop', 'direct'].includes(key) ? 'ci-catalog-good' :
      ['blocked', 'empty', 'inferred'].includes(key) ? 'ci-catalog-watch' : '';
    return <span className={tone}>{format(value)}</span>;
  }

  return <section className="ci-panel ci-catalog">
    <div className="ci-head">
      <h2>{demand ? t('Demanda por búsqueda', 'Demand by search term') : t('Rendimiento por modelo', 'Model performance')}</h2>
      <input type="search" className="ci-input" value={search} aria-label={placeholder} placeholder={placeholder}
        onChange={e => { setSearch(e.target.value); setPage(0); }} />
    </div>
    <div className="ci-catalog-filters">
      {[[ '', t('Todos', 'All') ], ...filters].map(([key, label]) =>
        <button key={key} type="button" className="ci-btn" aria-pressed={mode === key}
          onClick={() => {
            setMode(key);
            setOrder({ key: key === 'idle' ? 'searches' : key, desc: true });
            setPage(0);
          }}>{label}</button>
      )}
    </div>
    <p className="ci-muted ci-catalog-help">{demand
      ? t('El cambio es la diferencia de consultas frente al período anterior. Abre un término para revisar la oferta actual.',
          'Change compares search counts with the previous period. Open a term to check the current catalog.')
      : t('Ventas e ingresos requieren un pago con modelo de interés registrado. Los indicios son primeras solicitudes en las 24 horas posteriores a otros pagos y se cuentan aparte.',
          'Sales and revenue require a paid order with recorded model intent. Inferred matches count first link requests within 24 hours of other payments separately.')}</p>
    {rows.length ? <>
      <div className="ci-table-wrap">
        <table className="ci-table">
          <thead><tr>{columns.map(([key, label]) =>
            <th key={key} aria-sort={order.key === key ? (order.desc ? 'descending' : 'ascending') : 'none'}>
              <button type="button" onClick={() => {
                setOrder({ key, desc: key === order.key ? !order.desc : !['term', 'title'].includes(key) });
                setPage(0);
              }}>{label} {order.key === key ? (order.desc ? '↓' : '↑') : <SortRounded aria-hidden="true" />}</button>
            </th>
          )}</tr></thead>
          <tbody>{rows.slice(start, start + PAGE_SIZE).map(row =>
            <tr key={row.id ?? row.term}>{columns.map(([key]) => <td key={key}>{renderCell(key, row)}</td>)}</tr>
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
      : t('Los intentos son clics en descargar. Los enlaces reflejan solicitudes registradas, sin confirmar la transferencia en MEGA. Los importes en COP incluyen conversiones estimadas.',
          'Clicks measure download attempts. Links count recorded requests. MEGA transfers cannot be confirmed. COP amounts include estimated conversions.')}</p>
    {!demand && <p className="ci-muted">{t('Las interacciones y la atribución por modelo se registran desde el 29 de diciembre de 2026. Los eventos del navegador se conservan 120 días.',
      'Model interactions and attribution started on December 29, 2026. Browser events are retained for 120 days.')}</p>}
    {(data.partial || data.count > data.rows.length) && <p className="ci-catalog-watch">
      {t('Vista limitada a los principales resultados del período.', 'Limited to top results for this period.')}
      {data.partial && t(' Totales parciales por volumen.', ' Partial totals due to volume.')}
    </p>}
  </section>;
}

export default function Catalog({ data, tab, en }) {
  const t = (es, english) => en ? english : es;
  const demand = tab === 'demand';
  const total = data.totals;
  const metrics = demand ? [
    [t('Consultas', 'Searches'), total.searches],
    [t('Consultas sin resultados', 'Zero-result searches'), total.empty],
    [t('Clics en resultados', 'Result clicks'), total.clicks],
    [t('Consultas del período anterior', 'Previous period searches'), total.previous],
  ] : [
    [t('Ventas atribuidas', 'Attributed sales'), total.direct],
    [t('Pagos con indicio', 'Inferred matches'), total.inferred],
    [t('Pagos sin modelo', 'Unmatched payments'), total.unknown],
    [t('Bloqueos Premium', 'Premium blocks'), total.blocked],
  ];
  return <div className="ci-stack">
    <div className="ci-kpis">{metrics.map(([label, value]) =>
      <div key={label} className="ci-kpi"><span>{label}</span>
        <strong>{value.toLocaleString(en ? 'en-US' : 'es-CO')}</strong>
      </div>
    )}</div>
    {demand && !!data.topics?.length && <section className="ci-panel ci-catalog">
      <h2>{t('Temas con más clics', 'Most clicked topics')}</h2>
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
