/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type MouseEventHandler, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Link.module.css';

export interface LinkProps {
  children?: ReactNode;
  className?: string;
  /** Visual emphasis variant — forwarded as a CSS class */
  design?: 'Default' | 'Subtle' | 'Emphasized';
  href?: string;
  rel?: string;
  style?: CSSProperties;
  target?: string;
  /** 'None' prevents text wrapping. @default 'Normal' */
  wrappingType?: 'Normal' | 'None';
  'data-testid'?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

export function Link({
  children,
  className,
  design = 'Default',
  href,
  rel,
  style,
  target,
  wrappingType = 'Normal',
  'data-testid': dataTestId,
  onClick,
}: LinkProps) {
  const isButtonRole = !href && !!onClick;

  return (
    <a
      className={cx(
        styles.link,
        design === 'Emphasized' && styles.emphasized,
        design === 'Subtle' && styles.subtle,
        wrappingType === 'None' && styles.wrappingNone,
        className,
      )}
      data-testid={dataTestId}
      href={href}
      rel={rel}
      role={isButtonRole ? 'button' : undefined}
      style={style}
      tabIndex={isButtonRole ? 0 : undefined}
      target={target}
      onClick={onClick}
    >
      {children}
    </a>
  );
}
