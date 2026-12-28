/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode } from 'react';

import cx from 'clsx';

import { Icon } from '../Icon';
import styles from './MessageStrip.module.css';

export interface MessageStripProps {
  design?: 'Information' | 'Positive' | 'Negative' | 'Critical';
  hideCloseButton?: boolean;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  'data-testid'?: string;
  onClose?: () => void;
  [key: `data-${string}`]: string | undefined;
}

const designIconMap: Record<string, string> = {
  Information: 'hint',
  Positive: 'sys-enter-2',
  Negative: 'error',
  Critical: 'alert',
};

export function MessageStrip({
  design = 'Information',
  hideCloseButton = true,
  children,
  className,
  style,
  'data-testid': dataTestId,
  onClose,
  ...rest
}: MessageStripProps) {
  return (
    <div
      className={cx(styles.strip, styles[`design${design}`], className)}
      data-testid={dataTestId}
      role="note"
      style={style}
      {...rest}
    >
      <div className={cx(styles.iconWrap, styles[`iconWrap${design}`])}>
        <Icon name={designIconMap[design]} />
      </div>
      <div className={styles.content}>{children}</div>
      {!hideCloseButton && (
        <button aria-label="Close" className={styles.closeBtn} type="button" onClick={onClose}>
          <Icon name="decline" />
        </button>
      )}
    </div>
  );
}
