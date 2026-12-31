'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
import Dialog from '@mui/material/Dialog';
import CheckRounded from '@mui/icons-material/CheckRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import ViewInArRounded from '@mui/icons-material/ViewInArRounded';
import { formatBytes } from '@/helpers/modelFileSize.mjs';
import './PremiumOffer.scss';

export default function PremiumOffer({
  modelTitle, modelImage, modelSizeBytes, isEn, onClose, onPlans, onGifts,
}) {
  const titleId = useId();
  const modelId = useId();
  const descriptionId = useId();
  const [brokenImage, setBrokenImage] = useState(null);
  const size = formatBytes(modelSizeBytes, true);
  const t = (es, en) => isEn ? en : es;

  return (
    <Dialog
      open
      className="model-premium-offer"
      aria-labelledby={`${titleId} ${modelId}`}
      aria-describedby={descriptionId}
      onClose={onClose}
      maxWidth={false}
    >
      <div className="model-premium-offer__header">
        <div className="model-premium-offer__art" aria-hidden="true">
          {modelImage && modelImage !== brokenImage ? (
            <Image src={modelImage} alt="" fill sizes="(max-width: 1280px) 100vw, 1280px"
              onError={() => setBrokenImage(modelImage)} />
          ) : <ViewInArRounded fontSize="large" />}
        </div>
        <div className="model-premium-offer__details">
          <span>{t('Modelo seleccionado', 'Selected model')}</span>
          <strong id={modelId}>{modelTitle || t('Modelo STL', 'STL model')}</strong>
          {size && <small>STL · {size}</small>}
        </div>
        <button type="button" className="model-premium-offer__close" onClick={onClose}
          aria-label={t('Cerrar', 'Close')}>
          <CloseRounded />
        </button>
      </div>
      <div className="model-premium-offer__body">
        <h2 id={titleId}>{t('Desbloquea este modelo', 'Unlock this model')}</h2>
        <p id={descriptionId}>
          {t('Con Premium puedes descargar esta figura y acceder a todo el catálogo.',
            'With Premium, you can download this model and access the entire catalog.')}
        </p>
        <ul>
          <li><CheckRounded />{t('Novedades diarias', 'Daily updates')}</li>
          <li><CheckRounded />{t('Búsqueda con IA', 'AI search')}</li>
        </ul>
        <button type="button" className="model-premium-offer__plans" onClick={onPlans}>
          <span aria-hidden="true">👑</span>{t('Desbloquear con Premium', 'Unlock with Premium')}
        </button>
        <button type="button" className="model-premium-offer__gifts" onClick={onGifts}>
          <span aria-hidden="true">🎁</span>{t('Reclamar Regalos del Día', 'Claim Daily Gifts')}
        </button>
        <div className="model-premium-offer__payment">
          <VerifiedUserOutlined />
          {t('Pago único. Sin renovación automática.', 'One-time payment. No automatic renewal.')}
        </div>
      </div>
    </Dialog>
  );
}
