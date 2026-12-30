export const APP_NAME = 'Sonivelo';
export const APP_AUTHOR = 'CleitinhoDEV';
export const NEON_STORAGE_KEY = 'sonivelo.neonAnimations';

export const ABOUT_LINKS = {
  project: 'https://github.com/cleitinhodev/sonivelo',
  site: 'https://www.bugzinho.com/',
  donate: 'https://www.bugzinho.com/donate',
};

export function isSafeExternalUrl(url) {
  try {
    const parsed = new URL(String(url || ''));
    return parsed.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

export function readNeonPreference(storage) {
  try {
    return storage?.getItem(NEON_STORAGE_KEY) !== 'off';
  } catch (_) {
    return true;
  }
}

export function writeNeonPreference(storage, enabled) {
  try {
    storage?.setItem(NEON_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch (_) {}
  return Boolean(enabled);
}

export function applyNeonPreference(doc, enabled) {
  const body = doc?.body;
  if (!body) return Boolean(enabled);
  body.classList.toggle('neon-disabled', !enabled);
  body.dataset.neon = enabled ? 'on' : 'off';
  return Boolean(enabled);
}

export function formatVersionLabel(version) {
  return `Versão ${version || '1.1.0'}`;
}
