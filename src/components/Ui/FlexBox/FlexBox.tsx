/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type CSSProperties, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './FlexBox.module.css';

export const FlexBoxDirection = {
  Row: 'Row',
  Column: 'Column',
  RowReverse: 'RowReverse',
  ColumnReverse: 'ColumnReverse',
} as const;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type FlexBoxDirection = (typeof FlexBoxDirection)[keyof typeof FlexBoxDirection];

export const FlexBoxAlignItems = {
  Start: 'Start',
  Center: 'Center',
  End: 'End',
  Stretch: 'Stretch',
  Baseline: 'Baseline',
} as const;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type FlexBoxAlignItems = (typeof FlexBoxAlignItems)[keyof typeof FlexBoxAlignItems];

export const FlexBoxJustifyContent = {
  Start: 'Start',
  Center: 'Center',
  End: 'End',
  SpaceBetween: 'SpaceBetween',
  SpaceAround: 'SpaceAround',
  SpaceEvenly: 'SpaceEvenly',
} as const;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type FlexBoxJustifyContent = (typeof FlexBoxJustifyContent)[keyof typeof FlexBoxJustifyContent];

export const FlexBoxWrap = {
  NoWrap: 'NoWrap',
  Wrap: 'Wrap',
  WrapReverse: 'WrapReverse',
} as const;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type FlexBoxWrap = (typeof FlexBoxWrap)[keyof typeof FlexBoxWrap];

export interface FlexBoxProps {
  children?: ReactNode;
  alignItems?: FlexBoxAlignItems | string;
  className?: string;
  direction?: FlexBoxDirection | string;
  gap?: string | number;
  id?: string;
  justifyContent?: FlexBoxJustifyContent | string;
  role?: string;
  style?: CSSProperties;
  title?: string;
  wrap?: FlexBoxWrap | string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'data-cy'?: string;
  'data-testid'?: string;
  [key: `data-${string}`]: string | undefined;
}

const directionMap: Record<string, CSSProperties['flexDirection']> = {
  Row: 'row',
  Column: 'column',
  RowReverse: 'row-reverse',
  ColumnReverse: 'column-reverse',
};

const alignItemsMap: Record<string, CSSProperties['alignItems']> = {
  Start: 'flex-start',
  Center: 'center',
  End: 'flex-end',
  Stretch: 'stretch',
  Baseline: 'baseline',
};

const justifyContentMap: Record<string, CSSProperties['justifyContent']> = {
  Start: 'flex-start',
  Center: 'center',
  End: 'flex-end',
  SpaceBetween: 'space-between',
  SpaceAround: 'space-around',
  SpaceEvenly: 'space-evenly',
};

const wrapMap: Record<string, CSSProperties['flexWrap']> = {
  NoWrap: 'nowrap',
  Wrap: 'wrap',
  WrapReverse: 'wrap-reverse',
};

export function FlexBox({
  children,
  alignItems,
  className,
  direction,
  gap,
  id,
  justifyContent,
  role,
  style,
  title,
  wrap,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'data-cy': dataCy,
  'data-testid': dataTestId,
  ...restDataProps
}: FlexBoxProps) {
  const computedStyle: CSSProperties = {
    ...(direction && { flexDirection: directionMap[direction] ?? (direction as CSSProperties['flexDirection']) }),
    ...(alignItems && { alignItems: alignItemsMap[alignItems] ?? alignItems }),
    ...(justifyContent && { justifyContent: justifyContentMap[justifyContent] ?? justifyContent }),
    ...(wrap && { flexWrap: wrapMap[wrap] ?? (wrap as CSSProperties['flexWrap']) }),
    ...(gap !== undefined && { gap: typeof gap === 'number' ? `${gap}px` : gap }),
    ...style,
  };

  return (
    <div
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={cx(styles.flexBox, className)}
      data-cy={dataCy}
      data-testid={dataTestId}
      id={id}
      role={role}
      style={computedStyle}
      title={title}
      {...restDataProps}
    >
      {children}
    </div>
  );
}
