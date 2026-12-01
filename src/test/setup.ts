import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// jsdom has no <dialog> API. A minimal stand-in for component tests: open state, and focus as browsers do it
// (HTML dialog focusing steps): [autofocus], else the first focusable element in tree order, whatever its kind.
// Until S1.3b-P9 it focused the first button, which hid that a dialog with a field before its buttons focuses
// the field in a browser. The real behaviour (inert page, Esc, focus trap) is checked in the browser tests.
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]';
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
    (this.querySelector<HTMLElement>('[autofocus]') ?? this.querySelector<HTMLElement>(FOCUSABLE))?.focus();
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
}
