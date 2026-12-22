/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  type CSSProperties,
  forwardRef,
  type ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useReducer,
  useRef,
} from 'react';
import { createPortal } from 'react-dom';

import cx from 'clsx';

import styles from './Popover.module.css';

export interface PopoverHandle {
  opener: HTMLElement | null;
}

export interface PopoverProps {
  opener?: string | HTMLElement | null;
  open: boolean;
  placement?: string;
  header?: ReactNode;
  headerText?: string;
  footer?: ReactNode;
  accessibleRole?: string;
  preventInitialFocus?: boolean;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  'data-testid'?: string;
  onClose?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

function resolveOpener(
  opener: string | HTMLElement | null | undefined,
  imperative: HTMLElement | null,
): HTMLElement | null {
  if (typeof opener === 'string') return document.getElementById(opener);
  if (opener instanceof HTMLElement) return opener;
  return imperative;
}

function calcPosition(el: HTMLElement, placement: string): { top?: number; bottom?: number; left: number } {
  const rect = el.getBoundingClientRect();
  if (placement === 'Top') {
    return { bottom: window.innerHeight - rect.top + 4, left: rect.left };
  }
  if (rect.bottom + 300 > window.innerHeight && rect.top > 300) {
    return { bottom: window.innerHeight - rect.top + 4, left: rect.left };
  }
  return { top: rect.bottom + 4, left: rect.left };
}

export const Popover = forwardRef<PopoverHandle, PopoverProps>(function Popover(
  {
    opener: openerProp,
    open,
    placement = 'Bottom',
    header,
    headerText,
    footer,
    accessibleRole: _accessibleRole,
    preventInitialFocus: _preventInitialFocus,
    children,
    className,
    style,
    'data-testid': dataTestId,
    onClose,
    onMouseEnter,
    onMouseLeave,
  },
  fwdRef,
) {
  const imperativeOpenerRef = useRef<HTMLElement | null>(null);
  const [, forceUpdate] = useReducer((x: number) => x + 1, 0);
  const popoverRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(fwdRef, () => ({
    get opener() {
      return imperativeOpenerRef.current;
    },
    set opener(v: HTMLElement | null) {
      imperativeOpenerRef.current = v;
      forceUpdate();
    },
  }));

  const resolvedOpener = resolveOpener(openerProp, imperativeOpenerRef.current);
  const pos = open && resolvedOpener ? calcPosition(resolvedOpener, placement) : null;

  const handleClose = useCallback(() => onClose?.(), [onClose]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open, handleClose]);

  if (!open || !pos) return null;

  const posStyle: CSSProperties = {
    top: pos.top !== undefined ? pos.top : undefined,
    bottom: pos.bottom !== undefined ? pos.bottom : undefined,
    left: pos.left,
  };

  const resolvedHeader = header ?? (headerText ? <div>{headerText}</div> : null);

  return createPortal(
    <div
      ref={popoverRef}
      className={cx(styles.popover, className)}
      data-testid={dataTestId}
      style={{ ...posStyle, ...style }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {resolvedHeader && <div className={styles.header}>{resolvedHeader}</div>}
      <div className={styles.body}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>,
    document.body,
  );
});

export const ResponsivePopover = Popover;
