/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  type KeyboardEvent,
  type ReactNode,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import cx from 'clsx';

import { MenuContext } from './MenuContext';
import styles from './Menu.module.css';

// ---------------------------------------------------------------------------
// MenuHandle — public ref interface (matches UI5 imperative opener API)
// ---------------------------------------------------------------------------

export type MenuHandle = {
  opener: HTMLElement | null;
};

// ---------------------------------------------------------------------------
// MenuProps
// ---------------------------------------------------------------------------

export interface MenuProps {
  children?: ReactNode;
  className?: string;
  opener?: string | HTMLElement | null;
  open: boolean;
  'data-testid'?: string;
  onClose?: () => void;
  onItemClick?: (event: {
    detail: { item: HTMLElement };
    stopPropagation: () => void;
    stopImmediatePropagation: () => void;
  }) => void;
}

// ---------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------

export const Menu = forwardRef<MenuHandle, MenuProps>(function Menu(
  { children, className, opener: openerProp, open, 'data-testid': dataTestId, onClose, onItemClick },
  ref,
) {
  // Imperative opener set via ref.opener = element
  const imperativeOpenerRef = useRef<HTMLElement | null>(null);
  const [, forceUpdate] = useReducer((x: number) => x + 1, 0);

  useImperativeHandle(
    ref,
    () => ({
      get opener() {
        return imperativeOpenerRef.current;
      },
      set opener(v: HTMLElement | null) {
        imperativeOpenerRef.current = v;
        forceUpdate();
      },
    }),
    [],
  );

  // Resolve the actual opener element
  const resolvedOpener =
    typeof openerProp === 'string' ? document.getElementById(openerProp) : (openerProp ?? imperativeOpenerRef.current);

  // Position state
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const menuRef = useRef<HTMLDivElement>(null);
  const resolvedOpenerRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    resolvedOpenerRef.current = resolvedOpener ?? null;
  });

  useLayoutEffect(() => {
    if (!open || !resolvedOpener) return;
    const rect = resolvedOpener.getBoundingClientRect();
    const menuEl = menuRef.current;
    const menuHeight = menuEl?.offsetHeight ?? 300;
    const menuWidth = menuEl?.offsetWidth ?? 160;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= menuHeight ? rect.bottom : Math.max(0, rect.top - menuHeight);
    const left = Math.min(rect.left, window.innerWidth - menuWidth - 8);
    setPosition({ top, left });
  }, [open, resolvedOpener]);

  // Close on Escape / outside click
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        if (!resolvedOpenerRef.current?.contains(target)) {
          onClose?.();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open, onClose]);

  // Focus management
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const registerItem = useCallback((el: HTMLButtonElement | null) => {
    if (el && !itemRefs.current.includes(el)) {
      itemRefs.current.push(el);
    }
  }, []);

  // Reset on open
  useEffect(() => {
    if (open) {
      itemRefs.current = [];
      setFocusedIndex(-1);
      setTimeout(() => menuRef.current?.focus(), 0);
    }
  }, [open]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter((el): el is HTMLButtonElement => !!el && !el.disabled);
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (focusedIndex + 1) % items.length;
      setFocusedIndex(next);
      items[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (focusedIndex - 1 + items.length) % items.length;
      setFocusedIndex(prev);
      items[prev]?.focus();
    }
  };

  if (!open) return null;

  return createPortal(
    <MenuContext.Provider value={{ onItemClick, onClose, focusedIndex, setFocusedIndex, registerItem }}>
      <div
        ref={menuRef}
        className={cx(styles.menu, className)}
        data-testid={dataTestId}
        role="menu"
        style={{ top: position.top, left: position.left }}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        {children}
      </div>
    </MenuContext.Provider>,
    document.body,
  );
});
