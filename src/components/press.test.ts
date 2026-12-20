import { fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pressingButton } from './press';

// F-1: blur checks wait while a button is being pressed.
describe('pressingButton (F-1)', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  const setup = () => {
    document.body.innerHTML = '<button type="submit"><span>Save</span></button><p>text</p>';
    return { button: document.querySelector('button')!, text: document.querySelector('p')! };
  };

  it('is set by pressing a button (also on its inner text) and cleared by pressing anything else', () => {
    const { button, text } = setup();
    fireEvent.pointerDown(button.querySelector('span')!);
    expect(pressingButton()).toBe(true);
    fireEvent.pointerDown(text);
    expect(pressingButton()).toBe(false);
  });

  it('is cleared by any key, a cancelled press, and once the click has run', () => {
    vi.useFakeTimers();
    const { button } = setup();
    fireEvent.pointerDown(button);
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(pressingButton()).toBe(false);
    fireEvent.pointerDown(button);
    fireEvent.pointerCancel(button);
    expect(pressingButton()).toBe(false);
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    expect(pressingButton()).toBe(true); // still set while the click's own handlers run
    vi.runAllTimers();
    expect(pressingButton()).toBe(false);
  });
});
