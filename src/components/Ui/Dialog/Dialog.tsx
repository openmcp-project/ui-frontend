/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';

import cx from 'clsx';

import styles from './Dialog.module.css';

export interface DialogProps {
  children?: ReactNode;
  className?: string;
  footer?: ReactNode;
  header?: ReactNode;
  headerText?: string;
  initialFocus?: string;
  open: boolean;
  stretch?: boolean;
  style?: CSSProperties;
  'data-testid'?: string;
  onClose?: () => void;
  onOpen?: () => void;
}

export function Dialog({
  children,
  className,
  footer,
  header,
  headerText,
  initialFocus: _initialFocus,
  open,
  stretch,
  style,
  'data-testid': dataTestId,
  onClose,
  onOpen,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) {
        el.showModal();
        onOpen?.();
      }
    } else {
      if (el.open) el.close();
    }
  }, [open, onOpen]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const handler = (e: Event) => {
      e.preventDefault();
      onClose?.();
    };
    el.addEventListener('cancel', handler);
    return () => el.removeEventListener('cancel', handler);
  }, [onClose]);

  const resolvedHeader = header ?? (headerText ? <div className={styles.defaultHeader}>{headerText}</div> : null);

  return (
    <dialog
      ref={dialogRef}
      className={cx(styles.dialog, stretch && styles.stretch, className)}
      data-testid={dataTestId}
      style={style}
    >
      {resolvedHeader && <div className={styles.header}>{resolvedHeader}</div>}
      <div className={styles.body}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </dialog>
  );
}
