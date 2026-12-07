/**
 * PlayHour moved from GitHub Pages to Firebase Hosting. The browser keeps each address's data apart,
 * so the old address offers a link that carries the backup in the URL fragment (`#traer=…`), which is
 * never sent to any server. The new address reads it once, imports it and cleans the URL.
 */

/** Where the app lives now. */
export const NEW_HOME = 'https://playhour-app.web.app/';
export const MOVE_PARAM = 'traer';

/** True on the old GitHub Pages address. */
export const isOldHome = (host: string): boolean => host.endsWith('github.io');

const toB64Url = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string): Uint8Array => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

/** The backup as URL-safe text. */
export function encodeMove(data: unknown): string {
  return toB64Url(new TextEncoder().encode(JSON.stringify(data)));
}

/** The backup back from the fragment, or null if it is not readable. */
export function decodeMove(text: string): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(fromB64Url(text)));
  } catch {
    return null;
  }
}

/** The link that opens the new address with this device's data. */
export const moveLink = (data: unknown): string => `${NEW_HOME}#${MOVE_PARAM}=${encodeMove(data)}`;

/** The carried text in a location hash (`#traer=…`), if any. */
export function movedText(hash: string): string | null {
  const m = new RegExp(`^#${MOVE_PARAM}=([A-Za-z0-9_-]+)$`).exec(hash);
  return m ? m[1] : null;
}
