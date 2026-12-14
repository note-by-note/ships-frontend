'use client';

// "Are you sure?" for anything that emails people, signs them out or can't be
// undone. One dialog for the whole site:
//
//   const confirm = useConfirm();
//   if (!(await confirm({ title: 'Remove this?', confirmLabel: 'Remove', danger: true }))) return;
//
// The button says what will happen, never just "OK". For the few actions that
// matter most, `typeToConfirm` also asks for a name to be typed.

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, cx } from './index';
import { TextInput } from './fields';

/**
 * A dialog that keeps the keyboard inside it and closes on Escape. It sits at
 * the end of the page, so a private page locking underneath can't hide it and
 * leave everything unclickable.
 */
export function Modal({
  title,
  onClose,
  locked,
  wide,
  children,
}: {
  title: string;
  onClose: () => void;
  /** While saving: Escape does nothing, so a half-done change isn't hidden. */
  locked?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) onClose();
      }}
      className={cx(
        'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl bg-white p-6 text-ink shadow-xl backdrop:bg-navy/50',
        wide ? 'max-w-xl' : 'max-w-md',
      )}
    >
      <h2 id={titleId} className="font-display text-xl font-bold text-navy">
        {title}
      </h2>
      {children}
    </dialog>,
    document.body,
  );
}

export interface ConfirmOptions {
  title: string;
  /** What happens if they go ahead, in plain words. */
  body?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Text that has to be typed before the button works. */
  typeToConfirm?: string;
}

type Ask = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<{ options: ConfirmOptions; answer: (yes: boolean) => void } | null>(null);

  const ask = useCallback<Ask>(
    (options) =>
      new Promise((resolve) => {
        setOpen({
          options,
          answer: (yes) => {
            setOpen(null);
            resolve(yes);
          },
        });
      }),
    [],
  );

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {open ? <ConfirmDialog options={open.options} onAnswer={open.answer} /> : null}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (yes: boolean) => void }) {
  const [typed, setTyped] = useState('');
  const inputId = useId();
  const ready = !options.typeToConfirm || sameText(typed, options.typeToConfirm);

  return (
    <Modal title={options.title} onClose={() => onAnswer(false)}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) onAnswer(true);
        }}
      >
        {options.body ? <div className="mt-2 flex flex-col gap-2 text-sm text-ink-soft">{options.body}</div> : null}
        {options.typeToConfirm ? (
          <div className="mt-4">
            <label htmlFor={inputId} className="block text-sm text-ink">
              Type <strong>{options.typeToConfirm}</strong> to confirm
            </label>
            <TextInput
              id={inputId}
              className="mt-1.5"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => onAnswer(false)}>
            Cancel
          </Button>
          <Button type="submit" variant={options.danger ? 'danger' : 'primary'} disabled={!ready}>
            {options.confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Compares typed names without fussing over capitals or extra spaces. */
export function sameText(a: string, b: string) {
  const tidy = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
  return tidy(a) === tidy(b);
}

export function useConfirm(): Ask {
  const ask = useContext(ConfirmContext);
  if (!ask) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return ask;
}
