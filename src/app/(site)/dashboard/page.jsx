'use client';
import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import useStore from '../../../store/useStore';
import HttpService from '@/services/HttpService';
import useResolvedLanguage from '@/hooks/useResolvedLanguage';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import Link from 'next/link';
import { summarizeAccountFailures, isAccountAtCapacity } from '@/helpers/accountHealth';
import VpsMemoryWidget from '@/components/dashboard/Sidebar/VpsMemoryWidget';
import AssetsUploadedWidget from '@/components/dashboard/Sidebar/AssetsUploadedWidget';
import { successAlert, errorAlert } from '@/helpers/alerts';
import AssetsSubidos from '@/components/dashboard/modules/AssetsSubidos/AssetsSubidos';
import TotalArchivo from '@/components/dashboard/modules/TotalArchivo/TotalArchivo';
import Storage from '@/components/dashboard/modules/Storage/Storage';


import ReportsCard from '@/components/dashboard/modules/ReportsCard/ReportsCard';
import LastChecksCard from '@/components/dashboard/modules/LastChecksCard/LastChecksCard';
import TaxonomyCountsCard from '@/components/dashboard/modules/TaxonomyCountsCard/TaxonomyCountsCard';
import GiftCodes from '@/components/dashboard/modules/GiftCodes/GiftCodes';
import Help from '@/components/dashboard/DashboardHelp';


export default function Page() {
  return <Suspense fallback={null}><DashboardPage /></Suspense>;
}

function DashboardPage() {
  const en = useResolvedLanguage() === 'en';
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = useStore((s) => s.token);
  const roleId = useStore((s) => s.roleId);
  const hydrateToken = useStore((s) => s.hydrateToken);
  const hydrated = useStore((s) => s.hydrated);

  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const requested = String(searchParams.get('tab') || '').toLowerCase();
  const activeTab = ['campaigns', 'gift-codes'].includes(requested) ? requested : 'overview';
  const [accountsHealth, setAccountsHealth] = useState(null);
  const failures = summarizeAccountFailures(accountsHealth || []);
  const excessAccounts = (accountsHealth || []).filter(isAccountAtCapacity);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [campaignSaving, setCampaignSaving] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(null);
  const copyTimerRef = useRef(null);
  const [campaignForm, setCampaignForm] = useState({
    name: '',
    slug: '',
    source: '',
    medium: 'cpc',
    content: '',
    term: '',
    landingPath: '/',
    notes: '',
  });
  const campaignFieldLabels = {
    name: 'Nombre',
    slug: 'Slug de campana',
    source: 'Fuente (utm_source)',
    medium: 'Medio (utm_medium)',
    content: 'Contenido (utm_content)',
    term: 'Termino (utm_term)',
    landingPath: 'Landing Path',
    notes: 'Notas',
  };
  const http = new HttpService();

  useEffect(() => { hydrateToken() }, [hydrateToken]);

  useEffect(() => {
    const moved = { traffic: 'traffic', social: 'reels&view=social', payments: 'funnel&view=payments' };
    if (Object.hasOwn(moved, requested)) router.replace('/dashboard/inteligencia-comercial?tab=' + moved[requested]);
  }, [requested, router]);

  useEffect(() => {
    if (!hydrated) return; // esperar hidratación
    if (!token || roleId !== 2) router.replace('/login');
  }, [hydrated, token, roleId, router]);

  const loadCampaigns = async () => {
    try {
      setCampaignsLoading(true);
      const res = await http.getData('/admin/marketing/campaigns');
      setCampaigns(Array.isArray(res?.data?.items) ? res.data.items : []);
    } catch (e) {
      await errorAlert('Error', e?.response?.data?.message || 'No se pudieron cargar las campanas');
    } finally {
      setCampaignsLoading(false);
    }
  };

  const onCreateCampaign = async (e) => {
    e.preventDefault();
    const missing = Object.entries(campaignFieldLabels)
      .filter(([key]) => !String(campaignForm?.[key] || '').trim())
      .map(([, label]) => label);

    if (missing.length) {
      await errorAlert('Campos obligatorios', `Completa estos campos: ${missing.join(', ')}`);
      return;
    }

    try {
      setCampaignSaving(true);
      await http.postData('/admin/marketing/campaigns', campaignForm);
      await successAlert('Campana creada', 'Tu campana publicitaria fue creada con exito');
      setCampaignForm({
        name: '',
        slug: '',
        source: '',
        medium: 'cpc',
        content: '',
        term: '',
        landingPath: '/',
        notes: '',
      });
      await loadCampaigns();
    } catch (e2) {
      await errorAlert('Error', e2?.response?.data?.message || 'No se pudo crear la campana');
    } finally {
      setCampaignSaving(false);
    }
  };

  const onToggleCampaignActive = async (campaign) => {
    try {
      await http.putData('/admin/marketing/campaigns', campaign.id, {
        isActive: !campaign.isActive,
      });
      await loadCampaigns();
    } catch (e) {
      await errorAlert('Error', e?.response?.data?.message || 'No se pudo actualizar la campana');
    }
  };

  const copyTrackingUrl = async (campaignId, url) => {
    if (!url) {
      setCopyFeedback({ id: campaignId, ok: false });
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopyFeedback(null), 1400);
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopyFeedback({ id: campaignId, ok: true });
    } catch {
      setCopyFeedback({ id: campaignId, ok: false });
    }

    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopyFeedback(null), 1400);
  };

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const getCopyTooltipText = (campaignId) => {
    if (!copyFeedback || copyFeedback.id !== campaignId) return '';
    return copyFeedback.ok ? 'Copiado' : 'No se pudo copiar';
  };

  const isCopyFeedbackVisible = (campaignId) => {
    return Boolean(copyFeedback && copyFeedback.id === campaignId);
  };

  const getCopyFeedbackClass = (campaignId) => {
    if (!copyFeedback || copyFeedback.id !== campaignId) return '';
    return copyFeedback.ok ? 'is-success' : 'is-error';
  };

  useEffect(() => {
    if (activeTab !== 'campaigns') {
      setCopyFeedback(null);
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'campaigns') {
      loadCampaigns();
    }
  }, [activeTab]);

  if (!hydrated) return null;
  if (!token || roleId !== 2) return null;

  const randomize = async () => {
    try {
      setLoading(true);
      await http.postData('/assets/randomize-free', { count: Number(count) || 0 });
      await successAlert('Listo', 'Se actualizaron los FREE aleatoriamente');
    } catch (e) {
      await errorAlert('Error', e?.response?.data?.message || 'No se pudo actualizar');
    } finally {
      setLoading(false);
    }
  };

  const toPct = (part, total) => {
    const p = Number(part || 0);
    const t = Number(total || 0);
    if (!Number.isFinite(p) || !Number.isFinite(t) || t <= 0) return '0%';
    return `${((p / t) * 100).toFixed(1)}%`;
  };

  const formatCop = (value) => {
    const amount = Number(value || 0);
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const InfoLabel = ({ htmlFor, label, es, english }) => (
    <span className="field-head">
      <label htmlFor={htmlFor}>{label}</label>
      <Help label={label} es={es} en={english} />
    </span>
  );

  return (
    <section className="dashboard-page-theme dashboard-refined">
      <div className="dashboard-page-content">
        {activeTab === 'overview' && (
          <>

            <header className="dash-operations-heading">
              <h1 className="dashboard-title">{en ? 'Operations' : 'Operaciones'}</h1>
              <Link href="/dashboard/inteligencia-comercial"><InsightsOutlined />{en ? 'Commercial insights' : 'Inteligencia comercial'} ↗</Link>
            </header>
            <div className="dashboard-kpi-row overview-kpis operations-stats">
              <AssetsSubidos />
              <TotalArchivo />
              <Storage />
              <div className={`stat-card failed-accounts ${failures.total > 0 ? 'has-failures' : ''}`}>
                <div className="label"><Link href="/dashboard/accounts?status=failed"><WarningAmberOutlined sx={{ fontSize: 14, mr: .5, verticalAlign: 'text-bottom' }} />Cuentas fallidas</Link>
                  <Help label={en ? 'Failed accounts' : 'Cuentas fallidas'} es="Cuentas MEGA con error o sesión vencida. Main guarda el original y Backup la copia. Pulsa el nombre de la tarjeta para revisar las afectadas." en="MEGA accounts with an error or expired session. Main stores the original and Backup stores a copy. Open the card to review affected accounts." />
                </div>
                <div className="value">{accountsHealth === null ? '…' : failures.total}</div>
                <div className="sub">Main {failures.main} · Backup {failures.backup}</div>
              </div>
              <div className={`stat-card failed-accounts ${excessAccounts.length > 0 ? 'has-failures' : ''}`}>
                <div className="label"><Link href="/dashboard/accounts?usage=over"><WarningAmberOutlined sx={{ fontSize: 14, mr: .5, verticalAlign: 'text-bottom' }} />Cuentas con exceso</Link>
                  <Help label={en ? 'Accounts at capacity' : 'Cuentas con exceso'} es="Cuentas principales y de respaldo que han llegado al 100 % de su espacio o lo superan. Si MEGA no informa la capacidad se usa la cuota configurada." en="Main and backup accounts using at least 100% of their storage. The configured quota applies if MEGA does not report capacity." />
                </div>
                <div className="value">{accountsHealth === null ? '…' : excessAccounts.length}</div>
                <div className="sub">Main {excessAccounts.filter(account => account.type === 'main').length} · Backup {excessAccounts.filter(account => account.type === 'backup').length}</div>
              </div>
            </div>

            <section className="overview-section" aria-labelledby="operations-heading">
              <h2 id="operations-heading" className="overview-section-title">{en ? 'Infrastructure and reports' : 'Infraestructura y reportes'}</h2>
              <div className="overview-bottom">
                <div className="dash-status-strip overview-infrastructure" aria-label="Recursos del servidor y modelos subidos">
                  <VpsMemoryWidget compact />
                  <AssetsUploadedWidget compact />
                </div>
                <div className="overview-panel overview-checks"><LastChecksCard onAccountsChange={setAccountsHealth} /></div>
                <div className="overview-panel overview-reports"><ReportsCard /></div>
              </div>
            </section>
            <section className="overview-section">
              <h2 className="overview-section-title">{en ? 'Catalog and analytics' : 'Catálogo e informes'}
                <Help label={en ? 'Where are my reports?' : '¿Dónde están mis informes?'} es="Aquí siguen las categorías y etiquetas. Los accesos de esta sección abren las gráficas anteriores en Inteligencia comercial. Busca los pagos en Conversión y los gastos en Rentabilidad." en="Categories and tags remain here. These shortcuts open the original charts in Commercial insights. Find payment attempts under Conversion and expenses under Profitability." />
              </h2>
              <div className="overview-analysis">
                <div className="overview-panel"><TaxonomyCountsCard /></div>
                <nav className="dash-report-links">
                  {[
                    ['overview', 'Ventas y objetivo', 'Sales and goal'],
                    ['traffic', 'Tráfico y registros', 'Traffic and sign-ups'],
                    ['models&view=downloads', 'Descargas', 'Downloads'],
                    ['demand&view=searches', 'Búsquedas', 'Searches'],
                    ['reels&view=social', 'Redes sociales', 'Social media'],
                    ['funnel&view=payments', 'Intentos de pago', 'Payment attempts'],
                    ['buyers', 'Compradores', 'Buyers'],
                    ['profit&view=expenses', 'Ventas y gastos', 'Sales and expenses'],
                  ].map(([target, es, english]) => <Link key={target} href={'/dashboard/inteligencia-comercial?tab=' + target}>
                    {en ? english : es}<span aria-hidden>↗</span>
                  </Link>)}
                </nav>
              </div>
            </section>

          </>
        )}

        {activeTab === 'campaigns' && (
          <div className="campaigns-grid">
            <section className="campaign-card">
              <h3>{en ? 'Create campaign' : 'Crear campaña'} <Help label={en ? 'Create campaign' : 'Crear campaña'}
                es="Crea un enlace con etiquetas UTM para saber de dónde llegan las visitas. Copia el enlace completo y úsalo en el anuncio. Las etiquetas serán visibles para quien lo abra."
                en="Create a link with UTM tags to identify where visits come from. Copy the entire link into your ad. Anyone opening it can see the tags." /></h3>
              <form onSubmit={onCreateCampaign} className="campaign-form">
                <div>
                  <InfoLabel
                    htmlFor="campaign-name" label={en ? 'Name' : 'Nombre'}
                    es="Nombre interno para reconocer la campaña en el panel. Puedes incluir la red, el país y el mes."
                    english="Internal name for finding the campaign in this dashboard. You can include the network, country and month."
                  />
                  <input
                    id="campaign-name"
                    type="text"
                    required
                    value={campaignForm.name}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, name: e.target.value }))}
                    placeholder={en ? 'e.g. April TikTok Offer' : 'Ej. Promo abril TikTok'}
                  />
                </div>
                <div>
                  <InfoLabel
                    htmlFor="campaign-slug" label={en ? 'Campaign identifier (utm_campaign)' : 'Identificador de campaña (utm_campaign)'}
                    es="Texto único que permite atribuir visitas, registros y pagos a esta campaña. Usa minúsculas y guiones, como promo-abril-tiktok."
                    english="A unique identifier that links visits, sign-ups and payments to this campaign. Use lowercase letters and hyphens, such as april-tiktok-offer."
                  />
                  <input
                    id="campaign-slug"
                    type="text"
                    required
                    value={campaignForm.slug}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, slug: e.target.value }))}
                    placeholder={en ? 'e.g. april-tiktok-offer' : 'Ej. promo-abril-tiktok'}
                  />
                </div>
                <div>
                  <InfoLabel
                    htmlFor="campaign-source" label={en ? 'Source (utm_source)' : 'Fuente (utm_source)'}
                    es="Plataforma o sitio donde compartirás el enlace. Usa siempre el mismo nombre para cada fuente, como tiktok, youtube o google."
                    english="Platform or site where you will share the link. Keep names consistent for each source, such as tiktok, youtube or google."
                  />
                  <input
                    id="campaign-source"
                    type="text"
                    required
                    value={campaignForm.source}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, source: e.target.value }))}
                    placeholder={en ? 'e.g. tiktok' : 'Ej. tiktok'}
                  />
                </div>
                <div>
                  <InfoLabel
                    htmlFor="campaign-medium" label={en ? 'Medium (utm_medium)' : 'Medio (utm_medium)'}
                    es="Cómo llega la visita. Usa cpc si pagas por clic, organic-social para publicaciones sin pauta o email para un correo."
                    english="How the visitor arrives. Use cpc for pay-per-click ads, organic-social for unpaid social posts or email for a newsletter."
                  />
                  <input
                    id="campaign-medium"
                    type="text"
                    required
                    value={campaignForm.medium}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, medium: e.target.value }))}
                    placeholder={en ? 'e.g. cpc' : 'Ej. cpc'}
                  />
                </div>
                <div>
                  <InfoLabel
                    htmlFor="campaign-content" label={en ? 'Content (utm_content)' : 'Contenido (utm_content)'}
                    es="Indica qué pieza lleva el enlace. Por ejemplo, video-1 o carrusel-a te permiten distinguir dos versiones del anuncio."
                    english="Identify the creative that contains the link. For example, video-1 and carousel-a distinguish two versions of the ad."
                  />
                  <input
                    id="campaign-content"
                    type="text"
                    required
                    value={campaignForm.content}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, content: e.target.value }))}
                    placeholder={en ? 'e.g. video-1' : 'Ej. video-1'}
                  />
                </div>
                <div>
                  <InfoLabel
                    htmlFor="campaign-term" label={en ? 'Term (utm_term)' : 'Término (utm_term)'}
                    es="Palabra clave o público al que diriges el anuncio, como miniaturas-resina. Es una etiqueta que eliges tú y puede diferir de la búsqueda real del visitante."
                    english="Keyword or audience you target, such as resin-miniatures. This is a label you choose and may differ from the visitor’s actual search."
                  />
                  <input
                    id="campaign-term"
                    type="text"
                    required
                    value={campaignForm.term}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, term: e.target.value }))}
                    placeholder={en ? 'e.g. dragon-stl' : 'Ej. dragon-stl'}
                  />
                </div>
                <div>
                  <InfoLabel
                    htmlFor="campaign-destination" label={en ? 'Landing path' : 'Ruta de destino'}
                    es="Página que verá el visitante. Escribe solo la ruta, como /search o /suscripcion. El sistema añade el dominio y las etiquetas UTM."
                    english="The page visitors will see. Enter only the path, such as /search or /suscripcion. The site adds the domain and UTM tags."
                  />
                  <input
                    id="campaign-destination"
                    type="text"
                    required
                    value={campaignForm.landingPath}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, landingPath: e.target.value }))}
                    placeholder={en ? 'e.g. / or /search' : 'Ej. / o /search'}
                  />
                </div>
                <div>
                  <InfoLabel
                    htmlFor="campaign-notes" label={en ? 'Notes' : 'Notas'}
                    es="Guarda aquí el objetivo, las fechas o el presupuesto de referencia. Las notas quedan fuera del enlace. El presupuesto escrito aquí no se suma a los gastos."
                    english="Record your goal, dates or planned budget. Notes stay out of the link. A budget written here does not add to recorded costs."
                  />
                  <textarea
                    id="campaign-notes"
                    required
                    value={campaignForm.notes}
                    onChange={(e) => setCampaignForm((v) => ({ ...v, notes: e.target.value }))}
                    placeholder={en ? 'Goal, budget, audience...' : 'Objetivo, presupuesto, audiencia...'}
                    rows={3}
                  />
                </div>
                <button className="btn btn-primary" type="submit" disabled={campaignSaving}>
                  {campaignSaving ? (en ? 'Saving...' : 'Guardando...') : (en ? 'Create campaign' : 'Crear campaña')}
                </button>
              </form>
            </section>

            <section className="campaign-card">
              <h3>{en ? 'Campaigns' : 'Campañas creadas'} <Help label={en ? 'Campaigns' : 'Campañas creadas'}
                es="Hoy empieza a medianoche en Colombia. El histórico reúne toda la actividad atribuida a cada campaña. Cambiar el estado en este panel no detiene los anuncios en otras plataformas."
                en="Today starts at midnight in Colombia. All-time figures include all activity attributed to each campaign. Changing the status here does not stop ads on other platforms." /></h3>
              {campaignsLoading && <p>{en ? 'Loading campaigns...' : 'Cargando campañas...'}</p>}
              {!campaignsLoading && campaigns.length === 0 && <p>{en ? 'No campaigns yet.' : 'No hay campañas todavía.'}</p>}
              {!campaignsLoading && campaigns.length > 0 && (
                <p className="field-head" style={{ flexWrap: 'wrap' }}>
                  <span>{en ? 'Visits and unique visitors' : 'Visitas y únicos'} <Help label={en ? 'Visits and unique visitors' : 'Visitas y únicos'}
                    es="Visitas cuenta las entradas registradas para la campaña. Únicos cuenta identificadores de navegador distintos. Una persona que usa dos dispositivos puede contar dos veces."
                    en="Visits count recorded arrivals from this campaign. Unique visitors count distinct browser identifiers. One person using two devices can count twice." /></span>
                  <span>{en ? 'Sales and revenue' : 'Compras e ingresos'} <Help label={en ? 'Sales and revenue' : 'Compras e ingresos'}
                    es="Cada pago completado atribuido a la campaña cuenta como una compra. Los ingresos suman esos pagos en pesos colombianos antes de comisiones y gastos."
                    en="Each completed payment attributed to this campaign counts as one sale. Revenue adds up those payments in Colombian pesos before fees and expenses." /></span>
                  <span>{en ? 'Rates' : 'Tasas'} <Help label={en ? 'Rates' : 'Tasas'}
                    es="Divide el segundo total entre el primero. Dos compras y diez registros dan 20 %. Pueden ser personas distintas, incluso registradas en otra fecha. Si el primer total es cero, se muestra 0 %."
                    en="Divide the second total by the first. Two purchases and ten sign-ups give 20%. Buyers may have signed up on a different date. A zero denominator displays as 0%." /></span>
                </p>
              )}
              {!campaignsLoading && campaigns.length > 0 && (
                <div className="campaign-list">
                  {campaigns.map((item) => {
                    const visits = Number(item?.stats?.visits || 0);
                    const registrations = Number(item?.stats?.registrations || 0);
                    const purchases = Number(item?.stats?.purchases || 0);

                    const visitsToday = Number(item?.statsToday?.visits || 0);
                    const registrationsToday = Number(item?.statsToday?.registrations || 0);
                    const purchasesToday = Number(item?.statsToday?.purchases || 0);

                    return (
                    <article key={item.id} className="campaign-item">
                      <div className="campaign-item-head">
                        <strong>{item.name}</strong>
                        <button
                          className={`campaign-status-btn ${item.isActive ? 'is-active' : 'is-inactive'}`}
                          type="button"
                          onClick={() => onToggleCampaignActive(item)}
                        >
                          {item.isActive ? (en ? 'Active' : 'Activa') : (en ? 'Inactive' : 'Inactiva')}
                        </button>
                      </div>
                      <div className="campaign-meta">
                        <span>utm_campaign: {item.slug}</span>
                        <span>{en ? 'Source' : 'Fuente'}: {item.source || '-'}</span>
                        <span>{en ? 'Medium' : 'Medio'}: {item.medium || '-'}</span>
                      </div>
                      
                      <div className="campaign-stats-grid" style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                        gap: '1rem',
                        marginTop: '1rem',
                        marginBottom: '1.5rem'
                      }}>
                        <div className="campaign-stats-col" style={{
                          background: 'rgba(255, 255, 255, 0.03)',
                          padding: '1rem',
                          borderRadius: '8px',
                          border: '1px solid rgba(255, 255, 255, 0.05)'
                        }}>
                          <h4 style={{ margin: '0 0 0.75rem 0', color: '#38bdf8', fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{en ? 'Today' : 'Hoy'} (UTC-5)</h4>
                          <div className="campaign-stats" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.85rem' }}>
                            <span>{en ? 'Visits' : 'Visitas'}: {visitsToday}</span>
                            <span>{en ? 'Unique visitors' : 'Únicos'}: {item?.statsToday?.uniqueVisitors || 0}</span>
                            <span>{en ? 'Sign-ups' : 'Registros'}: {registrationsToday}</span>
                            <span>{en ? 'Sales' : 'Compras'}: {purchasesToday}</span>
                            <span>{en ? 'Revenue' : 'Ingresos'}: {formatCop(item?.statsToday?.revenue || 0)}</span>
                          </div>
                          <div className="campaign-rates" style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.8rem', color: '#888' }}>
                            <span>{en ? 'Visit → Sign-up' : 'Visita → Registro'}: {toPct(registrationsToday, visitsToday)}</span>
                            <span>{en ? 'Visit → Sale' : 'Visita → Compra'}: {toPct(purchasesToday, visitsToday)}</span>
                            <span>{en ? 'Sign-up → Sale' : 'Registro → Compra'}: {toPct(purchasesToday, registrationsToday)}</span>
                          </div>
                        </div>

                        <div className="campaign-stats-col" style={{
                          background: 'rgba(255, 255, 255, 0.03)',
                          padding: '1rem',
                          borderRadius: '8px',
                          border: '1px solid rgba(255, 255, 255, 0.05)'
                        }}>
                          <h4 style={{ margin: '0 0 0.75rem 0', color: '#10b981', fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{en ? 'All time' : 'Total histórico'}</h4>
                          <div className="campaign-stats" style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.85rem' }}>
                            <span>{en ? 'Visits' : 'Visitas'}: {visits}</span>
                            <span>{en ? 'Unique visitors' : 'Únicos'}: {item?.stats?.uniqueVisitors || 0}</span>
                            <span>{en ? 'Sign-ups' : 'Registros'}: {registrations}</span>
                            <span>{en ? 'Sales' : 'Compras'}: {purchases}</span>
                            <span>{en ? 'Revenue' : 'Ingresos'}: {formatCop(item?.stats?.revenue || 0)}</span>
                          </div>
                          <div className="campaign-rates" style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.8rem', color: '#888' }}>
                            <span>{en ? 'Visit → Sign-up' : 'Visita → Registro'}: {toPct(registrations, visits)}</span>
                            <span>{en ? 'Visit → Sale' : 'Visita → Compra'}: {toPct(purchases, visits)}</span>
                            <span>{en ? 'Sign-up → Sale' : 'Registro → Compra'}: {toPct(purchases, registrations)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="campaign-url">
                        <input type="text" aria-label={en ? 'Campaign URL' : 'URL de campaña'} readOnly value={item.trackingUrl || ''} />
                        <div className="copy-url-wrap">
                          <button
                            className="copy-url-btn"
                            type="button"
                            onClick={() => copyTrackingUrl(item.id, item.trackingUrl || '')}
                          >
                            {en ? 'Copy URL' : 'Copiar URL'}
                          </button>
                          <span
                            className={`copy-url-tooltip ${isCopyFeedbackVisible(item.id) ? 'is-visible' : ''} ${getCopyFeedbackClass(item.id)}`}
                            role="status"
                            aria-live="polite"
                          >
                            {getCopyTooltipText(item.id)}
                          </span>
                        </div>
                      </div>
                    </article>
                  )})}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'gift-codes' && (
          <div className="dashboard-traffic-tab">
            <GiftCodes />
          </div>
        )}
      </div>
    </section>
  );
}
