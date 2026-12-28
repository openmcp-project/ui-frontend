/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type KeyboardEvent, type MouseEvent, type MouseEventHandler, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Card.module.css';

export interface CardHeaderProps {
  action?: ReactNode;
  additionalText?: string;
  avatar?: ReactNode;
  className?: string;
  interactive?: boolean;
  style?: CSSProperties;
  subtitleText?: string;
  titleText?: string;
  onClick?: MouseEventHandler<HTMLDivElement>;
}

export function CardHeader({
  action,
  additionalText,
  avatar,
  className,
  interactive,
  style,
  subtitleText,
  titleText,
  onClick,
}: CardHeaderProps) {
  const isInteractive = interactive && onClick;

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.(e as unknown as MouseEvent<HTMLDivElement>);
    }
  }

  return (
    <div
      className={cx(styles.cardHeader, className)}
      data-cy="card-header"
      role={isInteractive ? 'button' : undefined}
      style={style}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={isInteractive ? onClick : undefined}
      onKeyDown={isInteractive ? handleKeyDown : undefined}
    >
      {avatar && <div className={styles.avatar}>{avatar}</div>}
      <div className={styles.textBlock}>
        {titleText && <div className={styles.titleText}>{titleText}</div>}
        {subtitleText && <div className={styles.subtitleText}>{subtitleText}</div>}
      </div>
      {additionalText && <div className={styles.additionalText}>{additionalText}</div>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
