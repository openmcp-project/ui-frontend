/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ElementType, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Title.module.css';

export const TitleLevel = {
  H1: 'H1',
  H2: 'H2',
  H3: 'H3',
  H4: 'H4',
  H5: 'H5',
  H6: 'H6',
} as const;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type TitleLevel = (typeof TitleLevel)[keyof typeof TitleLevel];

export interface TitleProps {
  children?: ReactNode;
  className?: string;
  /** Semantic heading level (affects HTML tag). @default "H5" */
  level?: TitleLevel | string;
  /** Visual size, independent of semantic level. Defaults to the value of level. */
  size?: TitleLevel | string;
  style?: CSSProperties;
}

const tagMap: Record<string, ElementType> = {
  H1: 'h1',
  H2: 'h2',
  H3: 'h3',
  H4: 'h4',
  H5: 'h5',
  H6: 'h6',
};

const sizeClassMap: Record<string, string> = {
  H1: styles.sizeH1,
  H2: styles.sizeH2,
  H3: styles.sizeH3,
  H4: styles.sizeH4,
  H5: styles.sizeH5,
  H6: styles.sizeH6,
};

export function Title({ children, className, level = 'H5', size, style }: TitleProps) {
  const Tag = tagMap[level] ?? 'h5';
  const sizeClass = sizeClassMap[size ?? level] ?? styles.sizeH5;

  return (
    <Tag className={cx(styles.title, sizeClass, className)} style={style}>
      {children}
    </Tag>
  );
}
