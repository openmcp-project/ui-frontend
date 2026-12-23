/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Bar.module.css';

export interface BarProps {
  design?: 'Header' | 'Footer' | 'Subheader';
  startContent?: ReactNode;
  middleContent?: ReactNode;
  endContent?: ReactNode;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  slot?: string;
}

export function Bar({ design, startContent, middleContent, endContent, children, className, style, slot }: BarProps) {
  return (
    <div
      className={cx(
        styles.bar,
        design === 'Header' && styles.barHeader,
        design === 'Footer' && styles.barFooter,
        className,
      )}
      slot={slot}
      style={style}
    >
      <div className={styles.start}>
        {startContent}
        {children}
      </div>
      {middleContent && <div className={styles.middle}>{middleContent}</div>}
      {endContent && <div className={styles.end}>{endContent}</div>}
    </div>
  );
}
