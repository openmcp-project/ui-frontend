/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type MouseEventHandler, type ReactNode, useContext, useRef, useState } from 'react';

import { type IconData, getIconDataSync } from '@ui5/webcomponents-base/dist/asset-registries/Icons.js';

import { MenuContext } from './MenuContext';
import styles from './Menu.module.css';

export interface MenuItemProps {
  additionalText?: string;
  children?: ReactNode;
  disabled?: boolean;
  icon?: string;
  text?: string;
  tooltip?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  [key: `data-${string}`]: string | undefined;
}

export function MenuItem({
  additionalText,
  children,
  disabled,
  icon,
  text,
  tooltip,
  onClick,
  ...dataProps
}: MenuItemProps) {
  const { onItemClick, onClose, registerItem } = useContext(MenuContext);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const hasChildren = Boolean(children);

  let paths: string[] | null = null;
  let viewBox = '0 0 512 512';
  if (icon) {
    const data = getIconDataSync(icon);
    if (data && 'pathData' in data) {
      const iconData = data as IconData;
      paths = Array.isArray(iconData.pathData) ? iconData.pathData : [iconData.pathData as string];
      viewBox = iconData.viewBox ?? '0 0 512 512';
    }
  }

  const handleClick: MouseEventHandler<HTMLButtonElement> = (e) => {
    if (disabled || !btnRef.current) return;
    if (hasChildren) {
      setExpanded((prev) => !prev);
      return;
    }
    onClick?.(e);
    onItemClick?.({ detail: { item: btnRef.current }, stopPropagation: () => {}, stopImmediatePropagation: () => {} });
    onClose?.();
  };

  return (
    <>
      <button
        ref={(el) => {
          btnRef.current = el;
          registerItem(el);
        }}
        aria-expanded={hasChildren ? expanded : undefined}
        className={styles.item}
        disabled={disabled}
        role="menuitem"
        title={tooltip}
        type="button"
        onClick={handleClick}
        {...dataProps}
      >
        {paths && (
          <svg aria-hidden className={styles.icon} viewBox={viewBox}>
            {paths.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </svg>
        )}
        {text}
        {additionalText && <span className={styles.additionalText}>{additionalText}</span>}
        {hasChildren && <span className={styles.expandArrow}>{expanded ? '▲' : '▼'}</span>}
      </button>
      {hasChildren && expanded && <div className={styles.submenu}>{children}</div>}
    </>
  );
}
