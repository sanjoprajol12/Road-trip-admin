import { useEffect, useId, useRef, type ReactNode } from 'react';

// DESIGN_SYSTEM §7 Dialog (owner decision D2, B7): the native <dialog> opened with showModal(), so the rest of
// the page is inert and the browser keeps focus inside. Focus moves to the first control (put the
// safest action first), and returns to whatever had it before the dialog opened. Esc closes only when `onCancel`
// is given. Named by its title and described by its text. On phones it fills the width less 16px gutters.
export function Dialog({
  open,
  title,
  children,
  actions,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  /** The buttons. Leave out when the body holds a form with its own buttons. */
  actions?: ReactNode;
  /** Called on Esc. Without it, Esc does nothing (the person must choose an action). */
  onCancel?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<Element | null>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnTo.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      const target = returnTo.current;
      if (target instanceof HTMLElement && target.isConnected) target.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault(); // React state decides whether it closes
        onCancel?.();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-md border border-line bg-page p-6 text-ink shadow-overlay backdrop:bg-night/60"
    >
      <h2 id={titleId} className="text-xl font-semibold">
        {title}
      </h2>
      <div id={bodyId} className="mt-3 text-muted">
        {children}
      </div>
      {actions && <div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
    </dialog>
  );
}
