'use client';

import React from 'react';
import FreebiesGame from './FreebiesGame';
import FreebiesMagnet from './FreebiesMagnet';
import useSmallScreen from './useSmallScreen';

/** Imán en pantallas grandes; por debajo de 1280 px, el minijuego de siempre. */
const FreebiesView = () => {
  const small = useSmallScreen();
  // En el servidor aún no se sabe el tamaño: se reserva el alto para que no salte el pie de página.
  if (small === null) return <div style={{ minHeight: '100svh' }} />;
  return small ? <FreebiesGame /> : <FreebiesMagnet />;
};

export default FreebiesView;
