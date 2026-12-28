/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Label.module.css';

export interface LabelProps {
  children?: ReactNode;
  className?: string;
  /** Content rendered after the label text (e.g. an info icon) */
  endContent?: ReactNode;
  /** Associates the label with a form control — maps to htmlFor */
  for?: string;
  required?: boolean;
  style?: CSSProperties;
  'data-testid'?: string;
}

export function Label({
  children,
  className,
  endContent,
  for: htmlFor,
  required,
  style,
  'data-testid': dataTestId,
}: LabelProps) {
  return (
    <label
      className={cx(styles.label, required && styles.required, className)}
      data-testid={dataTestId}
      htmlFor={htmlFor}
      style={style}
    >
      {children}
      {required && (
        <span aria-hidden="true" className={styles.asterisk}>
          {'*'}
        </span>
      )}
      {endContent}
    </label>
  );
}
