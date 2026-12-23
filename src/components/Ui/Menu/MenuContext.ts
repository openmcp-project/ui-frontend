/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { createContext } from 'react';

export interface MenuContextValue {
  focusedIndex: number;
  setFocusedIndex: (i: number) => void;
  registerItem: (el: HTMLButtonElement | null) => void;
  onClose?: () => void;
  onItemClick?: (event: {
    detail: { item: HTMLElement };
    stopPropagation: () => void;
    stopImmediatePropagation: () => void;
  }) => void;
}

export const MenuContext = createContext<MenuContextValue>({
  focusedIndex: -1,
  setFocusedIndex: () => {},
  registerItem: () => {},
});
