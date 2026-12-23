/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode, useState } from 'react';

import cx from 'clsx';

import styles from './Panel.module.css';

export interface PanelProps {
  children?: ReactNode;
  className?: string;
  /** Controlled collapsed state — when provided, overrides internal state */
  collapsed?: boolean;
  /** If true, panel is not collapsible. @default false */
  fixed?: boolean;
  /** Custom header content; overrides headerText when fixed. */
  header?: ReactNode;
  /** Simple text header (used for collapsible toggle label). */
  headerText?: string;
  /** Called when the panel toggle is clicked */
  onToggle?: () => void;
  style?: CSSProperties;
  'data-testid'?: string;
}

export function Panel({
  children,
  className,
  collapsed: collapsedProp,
  fixed = false,
  header,
  headerText,
  onToggle,
  style,
  'data-testid': dataTestId,
}: PanelProps) {
  const [internalExpanded, setInternalExpanded] = useState(true);
  const isControlled = collapsedProp !== undefined;
  const expanded = isControlled ? !collapsedProp : internalExpanded;

  function handleToggle() {
    if (onToggle) onToggle();
    if (!isControlled) setInternalExpanded((e) => !e);
  }

  return (
    <section className={cx(styles.panel, className)} data-testid={dataTestId} style={style}>
      {(fixed ? (header ?? headerText) : (headerText ?? header)) !== undefined && (
        <div className={styles.header}>
          {!fixed ? (
            <button aria-expanded={expanded} className={styles.toggle} onClick={handleToggle}>
              <span aria-hidden="true" className={cx(styles.arrow, expanded && styles.arrowOpen)} />
              <span className={styles.headerTitle}>{headerText}</span>
            </button>
          ) : (
            <div className={styles.fixedHeader}>{header ?? headerText}</div>
          )}
        </div>
      )}
      <div className={cx(styles.content, !fixed && !expanded && styles.collapsed)}>{children}</div>
    </section>
  );
}
