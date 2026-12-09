'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';

/*
  The app's own "are you sure?" box, in place of the browser's confirm() / alert() (same look as
  WarningModal, but it grows with the text).
    const [confirm, confirmModal] = useConfirm();
    if (!(await confirm({ title, message, confirmText, danger }))) return;
    ...render {confirmModal} anywhere in the component.
  message: text (line breaks kept); confirmText: the yes button; cancelText: null for a notice with
  one button (alert); danger: a red yes button. Escape or a click outside = cancel.
*/
const ConfirmModal = ({
  title = 'Please confirm',
  message,
  confirmText = 'Yes, continue',
  cancelText = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  const yesRef = useRef(null);
  useEffect(() => {
    yesRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div
      className="fixed inset-0 z-[200] bg-black/60 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white w-full max-w-md max-h-[90dvh] rounded-md shadow-md flex flex-col overflow-hidden text-text-black"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        <h1 className="bg-brand-blue text-text-white w-full py-3 px-4 text-center font-semibold">
          {title}
        </h1>
        <div className="flex flex-col items-center gap-4 px-5 py-5 overflow-y-auto">
          <Image src="/assets/warning.png" alt="" width={44} height={44} />
          {message && (
            <p className="text-sm text-center whitespace-pre-line">{message}</p>
          )}
          <div className="flex flex-wrap gap-3 w-full justify-center">
            <button
              ref={yesRef}
              type="button"
              onClick={onConfirm}
              className={`py-2 px-5 rounded-md shadow-md text-white font-semibold ${danger ? 'bg-error' : 'bg-brand-blue'}`}
            >
              {confirmText}
            </button>
            {cancelText && (
              <button
                type="button"
                onClick={onCancel}
                className="py-2 px-5 rounded-md shadow-md border border-gray-border bg-white"
              >
                {cancelText}
              </button>
            )}
          </div>
        </div>
        <footer className="bg-brand-blue h-3 w-full shrink-0" />
      </motion.div>
    </div>
  );
};

// -> [confirm(options) => Promise<boolean>, the modal to render]
export const useConfirm = () => {
  const [options, setOptions] = useState(null);
  const resolver = useRef(null);
  const confirm = useCallback(
    (next) =>
      new Promise((resolve) => {
        resolver.current?.(false); // a question still open is answered "no"
        resolver.current = resolve;
        setOptions(typeof next === 'string' ? { message: next } : next);
      }),
    []
  );
  const answer = useCallback((yes) => {
    resolver.current?.(yes);
    resolver.current = null;
    setOptions(null);
  }, []);
  const onConfirm = useCallback(() => answer(true), [answer]);
  const onCancel = useCallback(() => answer(false), [answer]);
  const modal = options ? (
    <ConfirmModal {...options} onConfirm={onConfirm} onCancel={onCancel} />
  ) : null;
  return [confirm, modal];
};

export default ConfirmModal;
