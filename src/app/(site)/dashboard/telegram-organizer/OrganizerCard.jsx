'use client'

import React, { memo } from 'react';
import VisibilityIcon from '@mui/icons-material/Visibility';
import useStore from '@/store/useStore';

// Tarjeta de la grilla. Memorizada: al cambiar la selección solo se repintan las tarjetas afectadas.
// `actions` es un objeto estable (no cambia entre renders) que delega en los handlers actuales de la página.
//
// Fotos: la imagen ocupa toda la tarjeta y el nombre aparece en hover sobre un degradado. Ese degradado
// y el nombre tienen pointer-events: none para que el ratón siga "encima" del <img> (la extensión de zoom
// del navegador detecta la imagen bajo el cursor).
// Telegram nombra los archivos "<canal>_<mensaje>_<nombre real>": se muestra el nombre real y el nº de mensaje aparte
const splitTelegramName = (name) => {
  const m = name.match(/^\d+_(\d+)_(.+)$/);
  return m ? { msgId: m[1], displayName: m[2] } : { msgId: null, displayName: name };
};

function OrganizerCard({ file, isSelectedAnchor, isSelectedFile, isToDelete, imageSrc, canPack, actions }) {
  const en = useStore(s => s.language === 'en');
  const same = file.identicalTo;
  const source = same && [same.channelName + ' #' + same.messageId, same.assetId && 'STL #' + same.assetId].filter(Boolean).join(' · ');
  const isAnchor = file.type === 'anchor';
  const { msgId, displayName } = isAnchor ? splitTelegramName(file.name) : {};
  return (
    <div
      className={`card ${isAnchor ? 'anchor' : 'image-card'} ${isSelectedAnchor ? 'selected-anchor' : ''} ${isSelectedFile ? 'selected-file' : ''} ${isToDelete ? 'to-delete' : ''}`}
      onClick={(e) => actions.onCardClick(file, e)}
      onMouseDown={(e) => actions.onCardMouseDown(file, e)}
      onMouseEnter={() => actions.onCardMouseEnter(file)}
      onMouseLeave={() => actions.onCardMouseLeave(file)}
    >
      <input
        type="checkbox"
        className="del-check"
        checked={isToDelete}
        onChange={() => {}}
        onClick={(e) => actions.onToggleDelete(file, e)}
      />
      <button className="delete-btn-quick" title="Eliminar" onClick={(e) => actions.onQuickDelete(file, e)}>🗑️</button>
      <button
        className="preview-btn-quick"
        title={isAnchor ? 'Ver contenido' : 'Ver en grande'}
        onClick={(e) => actions.onPreview(file, e)}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <VisibilityIcon fontSize="small" />
      </button>

      {isAnchor && (
        <>
          {canPack && (
            <>
              <button className="quick-pack left" title="Pack ←" onClick={(e) => actions.onQuickPack(file, 'left', e)}>⬅️</button>
              <button className="quick-pack right" title="Pack →" onClick={(e) => actions.onQuickPack(file, 'right', e)}>➡️</button>
            </>
          )}
          <div className="badge" title={same ? (en ? 'Identical file · ' : 'Archivo idéntico · ') + source : undefined}>
            {same ? (en ? 'COPY' : 'COPIA') : 'ASSET'}
          </div>
        </>
      )}

      {isAnchor ? (
        <>
          <div className="card-img">{file.isCompressed ? '📚' : '🗿'}</div>
          <div className="card-name asset-name" title={file.name}>{displayName}</div>
          {msgId && <div className="card-msg-id">#{msgId}</div>}
        </>
      ) : (
        <>
          <div className="card-img">
            <img src={imageSrc} loading="lazy" decoding="async" alt={file.name} title={file.name} draggable="false" />
          </div>
          <div className="card-photo-name">{file.name}</div>
        </>
      )}
    </div>
  );
}

export default memo(OrganizerCard);
