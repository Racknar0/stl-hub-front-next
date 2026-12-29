'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { modelCardProps } from '@/hooks/useModelView';
import CardImageSlider from '../../../components/common/CardImageSlider/CardImageSlider';
import AssetModal from '../../../components/common/AssetModal/AssetModal';
import { isAssetNSFW } from '../../../helpers/nsfwHelper';
import useStore from '../../../store/useStore';
import FreeModelsMagnet from './FreeModelsMagnet';
import useSmallScreen from '../freebies/useSmallScreen';
import '../search/search.scss'; // Reutilizar .results-grid y .fcard
import './FreeModels.scss';

const TEXTS = {
  es: {
    home: 'Inicio',
    freeModels: 'Modelos Gratis',
    pageTitle: 'Modelos 3D STL Gratis — Regalos del Día',
    pageDesc: 'Cada 24 horas seleccionamos 100 modelos de nuestro catálogo premium y los liberamos completamente gratis. Aquí tienes los primeros 33 modelos de hoy. ¡Consíguelos antes de que roten a la medianoche!',
    bannerBadge: 'Minijuego Diario',
    bannerTitle: '¡Desbloquea 67 regalos más hoy!',
    bannerDesc: 'Lanza el dado gratis hasta 3 veces al día en nuestro minijuego de regalos diarios para desbloquear dos capas adicionales de modelos premium.',
    bannerBtn: 'Lanzar Dado Ahora',
    bannerCaption: 'Los regalos rotan cada 24 horas a la medianoche.',
    viewDetail: 'Ver detalle',
    all: 'Todos',
    empty: 'Estamos preparando los regalos de hoy. Vuelve en un rato.',
    filterLabel: 'Filtrar por categoría',
  },
  en: {
    home: 'Home',
    freeModels: 'Free Models',
    pageTitle: 'Free 3D STL Models — Daily Gifts',
    pageDesc: 'Every 24 hours we select 100 models from our premium catalog and release them completely free. Here are the first 33 models for today. Get them before they rotate at midnight!',
    bannerBadge: 'Daily Minigame',
    bannerTitle: 'Unlock 67 more gifts today!',
    bannerDesc: 'Roll the dice for free up to 3 times a day in our daily gifts minigame to unlock two additional layers of free premium models.',
    bannerBtn: 'Roll Dice Now',
    bannerCaption: 'Gifts rotate every 24 hours at midnight.',
    viewDetail: 'View details',
    all: 'All',
    empty: "We are getting today's gifts ready. Please check back soon.",
    filterLabel: 'Filter by category',
  }
};

export default function FreeModelsClient({ initialItems = [], totalCount = 100, lang = 'es', children }) {
  const token = useStore((s) => s.token);
  const currentLang = lang === 'en' ? 'en' : 'es';
  const t = TEXTS[currentLang];
  const small = useSmallScreen();

  const pageDescText = currentLang === 'en'
    ? 'Every 24 hours we select hundreds of models from our premium catalog and release them completely free. Here are the first 33 models for today. Get them before they rotate at midnight!'
    : 'Cada 24 horas seleccionamos cientos de modelos de nuestro catálogo premium y los liberamos completamente gratis. Aquí tienes los primeros 33 modelos de hoy. ¡Consíguelos antes de que roten a la medianoche!';

  const bannerTitleText = currentLang === 'en'
    ? 'Unlock more gifts today!'
    : '¡Desbloquea más regalos hoy!';

  const [modalOpen, setModalOpen] = useState(false);
  const [modalAsset, setModalAsset] = useState(null);
  const [category, setCategory] = useState('');

  const UPLOAD_BASE = process.env.NEXT_PUBLIC_UPLOADS_BASE || 'http://localhost:3001/uploads';
  
  const imgUrl = (rel) => {
    if (!rel) return '';
    const clean = String(rel).trim().replace(/\\/g, '/').replace(/^\/+/, '');
    return `${UPLOAD_BASE}/${clean}`;
  };

  // Mapeamos los modelos al formato del Card y Modal
  const items = useMemo(() => {
    return initialItems.map((a) => {
      const isEn = currentLang === 'en';
      const title = isEn ? (a.titleEn || a.title) : (a.title || a.titleEn);
      const tagsEs = Array.isArray(a.tagsEs) ? a.tagsEs : (Array.isArray(a.tags) ? a.tags : []);
      const tagsEn = Array.isArray(a.tagsEn) ? a.tagsEn : tagsEs;
      const chips = isEn ? tagsEn : tagsEs;
      const images = Array.isArray(a.images) ? a.images : [];
      const thumb = images[0] ? imgUrl(images[0]) : '/placeholder.svg';
      return {
        id: a.id,
        slug: a.slug,
        isEn,
        detailUrl: isEn ? `/en/asset/${a.slug}` : `/asset/${a.slug}`,
        title,
        description: a.description,
        descriptionEn: a.descriptionEn,
        chips: chips || [],
        thumb,
        images: images.map(imgUrl),
        category: a.category,
        isPremium: !!a.isPremium,
        titleEn: a.titleEn,
        titleEs: a.title,
        chipsEs: tagsEs,
        chipsEn: tagsEn,
        tagSlugs: tagsEs,
        categoryEn: a.categoryEn,
        categories: Array.isArray(a.categories) ? a.categories : [],
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
        archiveSizeB: a.archiveSizeB,
        fileSizeB: a.fileSizeB,
      };
    });
  }, [initialItems, currentLang]);

  // Categorías con al menos dos modelos hoy, de más a menos
  const filters = useMemo(() => {
    const bySlug = new Map();
    items.forEach((it) => it.categories.forEach((c) => {
      if (!c?.slug) return;
      const name = String((currentLang === 'en' && c.nameEn) || c.name || c.slug);
      const entry = bySlug.get(c.slug) || { slug: c.slug, name: name.charAt(0).toUpperCase() + name.slice(1), count: 0 };
      entry.count += 1;
      bySlug.set(c.slug, entry);
    }));
    return [...bySlug.values()].filter((c) => c.count > 1).sort((a, b) => b.count - a.count);
  }, [items, currentLang]);

  const visible = useMemo(
    () => (category ? items.filter((it) => it.categories.some((c) => c?.slug === category)) : items),
    [items, category],
  );

  // Manejadores del modal
  const handleOpenAsset = (asset) => {
    setModalAsset(asset);
    setModalOpen(true);
  };

  const handleCloseAsset = () => {
    setModalOpen(false);
    setModalAsset(null);
  };

  const handlePrevAsset = () => {
    if (!visible.length || !modalAsset) return;
    const idx = visible.findIndex((a) => a.id === modalAsset.id);
    const prevIdx = (idx - 1 + visible.length) % visible.length;
    setModalAsset(visible[prevIdx]);
  };

  const handleNextAsset = () => {
    if (!visible.length || !modalAsset) return;
    const idx = visible.findIndex((a) => a.id === modalAsset.id);
    const nextIdx = (idx + 1) % visible.length;
    setModalAsset(visible[nextIdx]);
  };

  const gamePath = currentLang === 'en' ? '/en/freebies' : '/freebies';
  const loginPath = currentLang === 'en'
    ? `/en/login?returnTo=${encodeURIComponent(gamePath)}`
    : `/login?returnTo=${encodeURIComponent(gamePath)}`;

  const minigameLink = token ? gamePath : loginPath;

  // El servidor manda siempre la cuadrícula (enlaces y textos para Google); con
  // espacio suficiente, el navegador la cambia por el imán.
  const magnet = small === false && items.length > 0;
  let pageClass = 'free-models-page';
  if (magnet) pageClass += ' free-models-page--magnet';
  else if (small === null && items.length > 0) pageClass += ' free-models-page--pending';

  return (
    <main className={pageClass}>
      {/* Breadcrumb */}
      <div className="search-breadcrumb" style={{ maxWidth: '1200px', margin: '0 auto 24px' }}>
        <Link href={currentLang === 'en' ? '/en' : '/'} className="btn btn--purple" style={{ textDecoration: 'none', padding: '0.4rem 0.9rem', fontSize: '0.88rem', borderRadius: '8px' }}>
          {t.home}
        </Link>
        <span className="sep">/</span>
        <h2 className="title" style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.7)', fontWeight: '600' }}>
          {t.freeModels}
        </h2>
      </div>

      {/* Header */}
      <section className="free-models-header">
        <h1>{t.pageTitle}</h1>
        <p>{pageDescText}</p>
      </section>

      {filters.length > 1 && (
        <div className="free-models-filters" role="group" aria-label={t.filterLabel}>
          {[{ slug: '', name: t.all, count: items.length }, ...filters].map((c) => (
            <button
              type="button"
              key={c.slug || 'all'}
              aria-pressed={category === c.slug}
              onClick={() => setCategory(c.slug)}
            >
              {c.name} <span>{c.count}</span>
            </button>
          ))}
        </div>
      )}

      {items.length === 0 && <p className="free-models-empty">{t.empty}</p>}

      {magnet && (
        <FreeModelsMagnet
          items={visible}
          isEn={currentLang === 'en'}
          loggedIn={!!token}
          ctaHref={minigameLink}
          onOpen={handleOpenAsset}
        />
      )}

      {/* Grid de 33 modelos */}
      {!magnet && <section className="grid-container">
        <div className="results-grid">
          {visible.map((it, index) => (
            <article
              key={it.id}
              {...modelCardProps(it.id, 'free_models', index + 1)}
              className="fcard"
              onClick={() => handleOpenAsset(it)}
            >
              <div className="thumb">
                <CardImageSlider
                  images={it.images}
                  fallback={it.thumb}
                  alt={it.title || 'asset'}
                  sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 240px"
                  className="thumb-img"
                  isAdult={isAssetNSFW(it)}
                  priority={false}
                />
              </div>
      {it.chips && it.chips.length > 0 && (
        <div className="chips">
          {(it.chips || []).slice(0, 3).map((c, i) => (
            <span key={i} className="chip">
              #{c}
            </span>
          ))}
        </div>
      )}
      <div className="finfo">
        <div className="ftitle" style={{ fontSize: '0.9rem', height: '2.5rem', overflow: 'hidden' }}>
          {(() => {
            if (!it.title) return '-';
            const match = it.title.match(/^(\s*STL\s*-\s*)(.*)$/i);
            if (match) {
              const rest = match[2];
              const capitalized = rest.charAt(0).toUpperCase() + rest.slice(1);
              return (
                <>
                  <span className="sr-only">{match[1]}</span>
                  <span>{capitalized}</span>
                </>
              );
            }
            return it.title.charAt(0).toUpperCase() + it.title.slice(1);
          })()}
        </div>
        <div className="fbottom">
          <div className="fmeta" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', width: '100%', marginTop: 'auto' }}>
            <Link
              href={it.detailUrl}
              onClick={(e) => e.stopPropagation()}
              className="detail-link-btn"
            >
              {t.viewDetail}
            </Link>
          </div>
        </div>
      </div>
            </article>
          ))}
        </div>
      </section>}

      {/* Banner de Llamado a la Acción al Minijuego */}
      <section className="minigame-cta-banner">
        <div className="banner-content">
          <span className="badge">{t.bannerBadge}</span>
          <h2>{bannerTitleText}</h2>
          <p>{t.bannerDesc}</p>
        </div>
        <div className="banner-actions">
          <Link href={minigameLink} className="play-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Dado SVG icon */}
              <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="2"/>
              <circle cx="8" cy="8" r="1.5" fill="currentColor"/>
              <circle cx="16" cy="16" r="1.5" fill="currentColor"/>
              <circle cx="12" cy="12" r="1.5" fill="currentColor"/>
              <circle cx="8" cy="16" r="1.5" fill="currentColor"/>
              <circle cx="16" cy="8" r="1.5" fill="currentColor"/>
            </svg>
            <span>{t.bannerBtn}</span>
          </Link>
          {!token && (
            <p className="login-warning-text" style={{ color: '#ff4d4d', fontSize: '0.85rem', marginTop: '8px', marginBottom: '4px', fontWeight: 'bold', textAlign: 'center' }}>
              {currentLang === 'en'
                ? '⚠️ You must log in to roll the dice.'
                : '⚠️ Debes iniciar sesión para lanzar los dados.'}
            </p>
          )}
          <p className="btn-caption">{t.bannerCaption}</p>
        </div>
      </section>

      {children}

      {/* Modal del Asset */}
      {modalAsset && (
        <AssetModal
          open={modalOpen}
          onClose={handleCloseAsset}
          asset={modalAsset}
          descriptionLimit={250}
          onPrev={visible.length > 1 ? handlePrevAsset : undefined}
          onNext={visible.length > 1 ? handleNextAsset : undefined}
          isEn={currentLang === 'en'}
        />
      )}
    </main>
  );
}
