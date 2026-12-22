/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';

import cx from 'clsx';

import styles from './BusyIndicator.module.css';

export type BusyIndicatorSize = 'S' | 'M' | 'L';

export interface BusyIndicatorProps {
  /** Shows the spinner when true. @default false */
  active?: boolean;
  children?: ReactNode;
  className?: string;
  /** Delay in ms before the spinner appears (avoids flash for fast operations). @default 1000 */
  delay?: number;
  size?: BusyIndicatorSize;
  style?: CSSProperties;
  /** Accessible label for the spinner */
  text?: string;
  'data-cy'?: string;
  'data-testid'?: string;
}

export function BusyIndicator({
  active = false,
  children,
  className,
  delay = 1000,
  size = 'M',
  style,
  text,
  'data-cy': dataCy,
  'data-testid': dataTestId,
}: BusyIndicatorProps) {
  const [visible, setVisible] = useState(() => active && delay === 0);

  useEffect(() => {
    if (!active) {
      const timer = setTimeout(() => setVisible(false), 0);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [active, delay]);

  if (!children) {
    return visible ? (
      <div
        aria-label={text}
        className={cx(styles.standalone, styles[`size${size}`], className)}
        data-active={active ? 'true' : undefined}
        data-cy={dataCy}
        data-testid={dataTestId}
        role="progressbar"
        style={style}
      />
    ) : null;
  }

  return (
    <div
      className={cx(styles.wrapper, className)}
      data-active={active ? 'true' : undefined}
      data-cy={dataCy}
      data-testid={dataTestId}
      style={style}
    >
      {children}
      {visible && (
        <div className={styles.overlay}>
          <div aria-label={text} className={cx(styles.spinner, styles[`size${size}`])} role="progressbar" />
        </div>
      )}
    </div>
  );
}
