/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Text.module.css';

export interface TextProps {
  children?: ReactNode;
  className?: string;
  id?: string;
  role?: string;
  style?: CSSProperties;
  'data-cy'?: string;
  'data-testid'?: string;
}

export function Text({
  children,
  className,
  id,
  role,
  style,
  'data-cy': dataCy,
  'data-testid': dataTestId,
}: TextProps) {
  return (
    <span
      className={cx(styles.text, className)}
      data-cy={dataCy}
      data-testid={dataTestId}
      id={id}
      role={role}
      style={style}
    >
      {children}
    </span>
  );
}
