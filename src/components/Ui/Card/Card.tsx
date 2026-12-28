/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type KeyboardEventHandler, type MouseEventHandler, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Card.module.css';

export interface CardProps {
  children?: ReactNode;
  className?: string;
  header?: ReactNode;
  style?: CSSProperties;
  'data-cy'?: string;
  'data-testid'?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  onMouseEnter?: MouseEventHandler<HTMLElement>;
  onMouseLeave?: MouseEventHandler<HTMLElement>;
}

export function Card({
  children,
  className,
  header,
  style,
  'data-cy': dataCy,
  'data-testid': dataTestId,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: CardProps) {
  const interactive = Boolean(onClick);

  const handleKeyDown: KeyboardEventHandler<HTMLElement> = (e) => {
    if (onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick(e as unknown as React.MouseEvent<HTMLElement>);
    }
  };

  return (
    <div
      className={cx(styles.card, className)}
      data-cy={dataCy}
      data-testid={dataTestId}
      role={interactive ? 'button' : undefined}
      style={style}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={interactive ? handleKeyDown : undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {header}
      {children}
    </div>
  );
}
