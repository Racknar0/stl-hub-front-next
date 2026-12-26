'use client';

import React, { useSyncExternalStore } from 'react';
import FreebiesGame from '../freebies/FreebiesGame';
import FreebiesMagnet from './FreebiesMagnet';

// El imán necesita espacio: solo se muestra desde 1280 px de ancho
const SMALL_SCREEN = '(max-width: 1279.98px)';

const subscribe = (onChange) => {
  const media = window.matchMedia(SMALL_SCREEN);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

/** Por debajo de ese ancho se ve el minijuego de siempre. */
const FreebiesView = () => {
  const small = useSyncExternalStore(subscribe, () => window.matchMedia(SMALL_SCREEN).matches, () => null);
  // En el servidor aún no se sabe el tamaño: se reserva el alto para que no salte el pie de página.
  if (small === null) return <div style={{ minHeight: '100svh' }} />;
  return small ? <FreebiesGame /> : <FreebiesMagnet />;
};

export default FreebiesView;
