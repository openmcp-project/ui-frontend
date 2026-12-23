/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, useEffect, useState } from 'react';

import { type IconData, getIconData, getIconDataSync } from '@ui5/webcomponents-base/dist/asset-registries/Icons.js';
import cx from 'clsx';

import styles from './Icon.module.css';

export type IconDesign = 'Default' | 'Positive' | 'Critical' | 'Negative' | 'Information' | 'Neutral';

export interface IconProps {
  /** SAP icon name, e.g. "add" or the full module path like "SAP-icons-v5/add" */
  name: string | undefined;
  accessibleName?: string;
  className?: string;
  design?: IconDesign;
  /**
   * Shows the accessibleName as a native browser tooltip on hover.
   * Note: the Button component has a richer tooltip via the tooltip prop.
   */
  showTooltip?: boolean;
  slot?: string;
  style?: CSSProperties;
  'data-testid'?: string;
}

export function Icon({
  name,
  accessibleName,
  className,
  design = 'Default',
  showTooltip,
  slot,
  style,
  'data-testid': dataTestId,
}: IconProps) {
  const [iconData, setIconData] = useState<IconData | null>(() => {
    if (!name) return null;
    const d = getIconDataSync(name);
    return d && 'pathData' in d && (d as IconData).pathData ? (d as IconData) : null;
  });

  useEffect(() => {
    if (!name || iconData) return;
    let cancelled = false;
    getIconData(name).then((d: unknown) => {
      if (!cancelled && d && typeof d === 'object' && 'pathData' in d && (d as IconData).pathData) {
        setIconData(d as IconData);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [name, iconData]);

  if (!iconData) return null;
  const paths = Array.isArray(iconData.pathData) ? iconData.pathData : [iconData.pathData as string];
  const viewBox = iconData.viewBox ?? '0 0 512 512';

  return (
    <span
      aria-hidden={accessibleName ? undefined : true}
      aria-label={accessibleName}
      className={cx(styles.icon, design !== 'Default' && styles[`design${design}`], className)}
      data-name={name}
      data-testid={dataTestId}
      role={accessibleName ? 'img' : undefined}
      slot={slot}
      style={style}
    >
      <svg data-name={name} fill="currentColor" viewBox={viewBox}>
        {showTooltip && accessibleName && <title>{accessibleName}</title>}
        {paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </svg>
    </span>
  );
}
