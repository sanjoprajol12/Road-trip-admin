type ColorMode = 'light' | 'dark';
const storageKey = 'my-ride-nepal-color-mode';

export function readColorMode(): ColorMode {
  return document.documentElement.dataset.colorMode === 'dark' ? 'dark' : 'light';
}

function applyColorMode(mode: ColorMode) {
  document.documentElement.dataset.colorMode = mode;
}

export function initializeColorMode() {
  try {
    applyColorMode(localStorage.getItem(storageKey) === 'dark' ? 'dark' : 'light');
  } catch {
    applyColorMode('light');
  }
}

export function saveColorMode(mode: ColorMode) {
  applyColorMode(mode);
  try {
    localStorage.setItem(storageKey, mode);
  } catch {
    // The current page can still switch appearance when browser storage is unavailable.
  }
}
