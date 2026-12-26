import { useSyncExternalStore } from 'react';

// El imán necesita espacio: solo se muestra desde 1280 px de ancho
const SMALL_SCREEN = '(max-width: 1279.98px)';

const subscribe = (onChange) => {
  const media = window.matchMedia(SMALL_SCREEN);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

/** true por debajo de 1280 px, false desde ahí y null mientras no se sabe (servidor). */
export default function useSmallScreen() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(SMALL_SCREEN).matches, () => null);
}
