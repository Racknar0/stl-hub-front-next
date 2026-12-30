'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Swiper, SwiperSlide, useSwiper } from 'swiper/react';
import { A11y, Autoplay, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/a11y';
import './Testimonials.scss';
import { useI18n } from '../../../i18n';
import useResolvedLanguage from '../../../hooks/useResolvedLanguage';
import { getPublicReviews } from '../../../services/ReviewService';

// Opiniones reales aprobadas necesarias para reemplazar las de ejemplo (sin mezclarlas)
const MIN_REAL_REVIEWS = 6;

// Cada columna se desplaza como una unidad para mantener juntas sus dos opiniones.
const columnBreakpoints = {
	548: { slidesPerView: 2 },
	828: { slidesPerView: 3 },
	1108: { slidesPerView: 4 },
	1388: { slidesPerView: 5 },
	1668: { slidesPerView: 6 },
};

const defaultItems = [
	{
		es: 'Encontré el archivo, lo imprimí esa noche y quedó perfecto a la primera.',
		en: 'Found the file, printed it that night, and it worked first try.',
		name: 'Laura M.',
		role: 'Maker — Home Lab',
	},
	{
		es: 'Los modelos vienen limpios, sin errores de malla. Ahorro horas de reparación.',
		en: 'Models come clean, no mesh errors. Saves me hours of fixing.',
		name: 'Diego R.',
		role: '3D Tech — Freelance',
	},
	{
		es: 'Mis clientes notaron la mejora en calidad. Ya no vuelvo a los repos gratis al azar.',
		en: 'My clients noticed the quality boost. I’m done with random free repos.',
		name: 'Kevin T.',
		role: 'Print Bureau Owner',
	},
	{
		es: 'Los bundles valen cada centavo. Monté una vitrina completa en un fin de semana.',
		en: 'Bundles are worth every penny. Filled a display case in one weekend.',
		name: 'Brenda C.',
		role: 'Collector',
	},
	{
		es: 'La vista previa y las fotos reales ayudan a evitar sorpresas.',
		en: 'Previews and real photos help avoid surprises.',
		name: 'John P.',
		role: 'Cosplay Props',
	},
	{
		es: 'El soporte al cliente responde rápido y con soluciones, no guiones.',
		en: 'Support replies fast with actual solutions, not scripts.',
		name: 'Álvaro D.',
		role: 'Workshop Owner',
	},
	{
		es: 'Los archivos vienen con nombres claros y carpetas ordenadas.',
		en: 'Files come clearly named and well organized.',
		name: 'Pablo F.',
		role: 'QA Technician',
	},
	{
		es: 'Los freebies diarios me tienen volviendo cada mañana.',
		en: 'Daily freebies keep me coming back every morning.',
		name: 'Elise J.',
		role: 'Enthusiast',
	},
	{
		es: 'El soporte respondió en 15 min con un fix de archivo.',
		en: 'Support answered in 15 minutes with a file fix.',
		name: 'Daniel K.',
		role: 'Freelancer',
	},
	{
		es: 'Mis mejores ventas vinieron de packs encontrados aquí.',
		en: 'My best sales came from packs found here.',
		name: 'Gabriel U.',
		role: 'Merchant',
	},
];

const getInitials = (name = '') => {
	const parts = String(name).trim().split(/\s+/).slice(0, 2);
	return parts.map((p) => p[0]?.toUpperCase()).join('');
};

const ReviewQuote = ({ text = '', name, isEn }) => {
	const dialog = useRef(null);
	const swiper = useSwiper();
	const chars = Array.from(text);
	if (chars.length <= 110) return <p className="quote">“{text}”</p>;

	const readMore = () => {
		swiper.autoplay.stop();
		dialog.current.showModal();
	};

	return (
		<>
			<p className="quote">
				“{chars.slice(0, 110).join('').trimEnd()}…”{' '}
				<button type="button" aria-haspopup="dialog" onClick={readMore}>
					{isEn ? 'Read more' : 'Leer más'}
				</button>
			</p>
			<dialog className="review-detail" aria-label={name} ref={dialog}>
				<strong>{name}</strong>
				<p>“{text}”</p>
				<form method="dialog">
					<button type="submit">{isEn ? 'Close' : 'Cerrar'}</button>
				</form>
			</dialog>
		</>
	);
};

const Testimonials = ({ items = defaultItems }) => {
	const resolvedLanguage = useResolvedLanguage();
	const isEn = resolvedLanguage === 'en';
	const [realItems, setRealItems] = useState([]);

	useEffect(() => {
		let mounted = true;
		getPublicReviews()
			.then((res) => {
				const rows = res?.data?.items || [];
				if (mounted) setRealItems(rows.map((r) => ({
					id: r.id,
					es: r.text,
					en: r.text,
					name: r.displayName,
					rating: r.rating,
					downloads: r.downloads,
				})));
			})
			.catch(() => {});
		return () => { mounted = false; };
	}, []);

	const fallback = Array.isArray(items) && items.length ? items : defaultItems;
	const list = realItems.length >= MIN_REAL_REVIEWS ? realItems : fallback;
	const columns = [];
	for (let i = 0; i < list.length; i += 2) columns.push(list.slice(i, i + 2));
	const verifiedRole = isEn ? 'Verified maker' : 'Maker verificado';
	const { t } = useI18n?.() || { t: () => undefined };
	
	const title = (typeof t === 'function' && t('testimonials.title')) || 
		(isEn ? 'What makers say' : 'Lo que dicen los makers');
	const subtitle = (typeof t === 'function' && t('testimonials.subtitle')) || 
		(isEn ? 'Real opinions from our community' : 'Opiniones reales de nuestra comunidad');

	return (
		<section className="testimonials" aria-label={title}>
			<div className="container-narrow">
				<header className="p-header mb-4 text-center">
					<h3>{title}</h3>
					<p>{subtitle}</p>
				</header>
				<Swiper
					modules={[A11y, Autoplay, Navigation]}
					navigation
					a11y={{
						prevSlideMessage: isEn ? 'Previous reviews' : 'Opiniones anteriores',
						nextSlideMessage: isEn ? 'Next reviews' : 'Opiniones siguientes',
					}}
					autoplay={{ delay: 6000, pauseOnMouseEnter: true, disableOnInteraction: true }}
					rewind
					watchOverflow
					centerInsufficientSlides
					slidesPerView={1}
					spaceBetween={12}
					breakpointsBase="container"
					breakpoints={columnBreakpoints}
					touchStartPreventDefault={false}
					touchReleaseOnEdges={true}
				>
					{columns.map((pair, idx) => (
						<SwiperSlide key={pair[0].id ?? idx}>
							{pair.map((it, row) => (
								<article className="review-card" key={it.id ?? row}>
									<div className="meta">
										<div className="avatar" aria-hidden="true">
											{it.avatar ? <Image src={it.avatar} width={36} height={36} unoptimized alt="" /> : getInitials(it.name)}
										</div>
										<div className="id">
											<div className="name">{it.name}</div>
											<div className="role">
												{it.rating && <span className="stars" aria-label={`${it.rating}/5`}>{'★'.repeat(it.rating)}</span>}
												{it.role || verifiedRole}
											</div>
										</div>
									</div>
									<ReviewQuote text={isEn ? it.en || it.es : it.es || it.en} name={it.name} isEn={isEn} />
								</article>
							))}
						</SwiperSlide>
					))}
				</Swiper>
			</div>
		</section>
	);
};

export default Testimonials;
