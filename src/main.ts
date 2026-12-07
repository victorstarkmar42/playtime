import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/lexend/latin-400.css';
import '@fontsource/lexend/latin-600.css';
import './styles.css';
import { decodeMove, movedText } from './core/move';
import { checkBackup, DATA_KEYS, importData } from './core/storage';
import { createApp } from './ui/app';
import { setupPwa } from './ui/pwa';

/**
 * Arriving from the old address with `#traer=…`: bring that device's progress here, once.
 * Returns true when the page is reloading with the imported data.
 */
function arriveFromOldHome(): boolean {
  const carried = movedText(location.hash);
  if (!carried) return false;
  history.replaceState(null, '', location.pathname + location.search);
  const res = checkBackup(decodeMove(carried));
  if (!res.ok) return false;
  const hasOwn = localStorage.getItem(DATA_KEYS.progress) !== null;
  if (hasOwn && !confirm('¿Traer el progreso de la dirección anterior? Reemplaza el que hay en este dispositivo.')) return false;
  importData(res.backup);
  location.reload();
  return true;
}

const root = document.getElementById('app');
if (root && !arriveFromOldHome()) {
  createApp(root);
  setupPwa(root);
}
