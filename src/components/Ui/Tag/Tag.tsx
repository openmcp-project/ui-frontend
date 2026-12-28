/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type MouseEventHandler, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Tag.module.css';

export interface TagProps {
  children?: ReactNode;
  className?: string;
  colorScheme?: string | number;
  design?: 'Neutral' | 'Set1' | 'Set2';
  hideStateIcon?: boolean;
  id?: string;
  interactive?: boolean;
  style?: CSSProperties;
  title?: string;
  'data-testid'?: string;
  'data-inherited'?: string;
  onBlur?: () => void;
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLSpanElement>;
  onFocus?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export function Tag({
  children,
  className,
  colorScheme,
  design = 'Neutral',
  hideStateIcon: _hideStateIcon,
  id,
  interactive,
  style,
  title,
  'data-testid': dataTestId,
  'data-inherited': dataInherited,
  onBlur,
  onClick,
  onFocus,
  onMouseEnter,
  onMouseLeave,
}: TagProps) {
  const cls = cx(
    styles.tag,
    styles[`design${design}`],
    colorScheme !== undefined && styles[`colorScheme${colorScheme}`],
    className,
  );

  if (interactive) {
    return (
      <button
        className={cls}
        data-inherited={dataInherited}
        data-testid={dataTestId}
        id={id}
        style={style}
        title={title}
        type="button"
        onBlur={onBlur}
        onClick={onClick as MouseEventHandler<HTMLButtonElement>}
        onFocus={onFocus}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        {children}
      </button>
    );
  }

  return (
    <span
      className={cls}
      data-inherited={dataInherited}
      data-testid={dataTestId}
      id={id}
      style={style}
      title={title}
      onBlur={onBlur}
      onFocus={onFocus}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </span>
  );
}
