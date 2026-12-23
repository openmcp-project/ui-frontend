/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Toolbar.module.css';

export interface ToolbarProps {
  children?: ReactNode;
  className?: string;
  design?: 'Solid' | 'Transparent';
  style?: CSSProperties;
}

export function Toolbar({ children, className, design = 'Transparent', style }: ToolbarProps) {
  return (
    <div
      className={cx(styles.toolbar, design === 'Solid' && styles.designSolid, className)}
      role="toolbar"
      style={style}
    >
      {children}
    </div>
  );
}
