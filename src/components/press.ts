// F-1 (2026-12-04, DESIGN_SYSTEM §7 Form): a field's error appears when it loses focus. When that loss of focus
// comes from pressing a button (usually Submit), the new error line would push the button down before the mouse
// or finger is lifted, and the click would be lost. So forms skip the blur check while a button is being
// pressed; the submit runs the same checks a moment later. Keyboard users are unaffected: any key press clears
// the flag, so Tab still shows the error at once. Copied per app (TD-01).
let pressing = false;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e) => {
      pressing = e.target instanceof Element && e.target.closest('button') !== null;
    },
    true,
  );
  window.addEventListener('keydown', () => (pressing = false), true);
  window.addEventListener('pointercancel', () => (pressing = false), true);
  // After the click has run (touch screens move focus only after the finger is lifted, just before the click).
  window.addEventListener('click', () => setTimeout(() => (pressing = false)), true);
}

/** True while a button is being pressed: a blur check should wait for the submit instead. */
export const pressingButton = () => pressing;
