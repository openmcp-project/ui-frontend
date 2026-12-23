/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ChangeEventHandler, type CSSProperties, forwardRef, type ReactNode } from 'react';

import cx from 'clsx';

import styles from './Select.module.css';

export interface SelectProps {
  id?: string;
  name?: string;
  className?: string;
  disabled?: boolean;
  value?: string;
  valueState?: string;
  valueStateMessage?: ReactNode;
  accessibleName?: string;
  style?: CSSProperties;
  'data-cy'?: string;
  'data-name'?: string;
  'data-testid'?: string;
  onChange?: ChangeEventHandler<HTMLSelectElement>;
  children?: ReactNode;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    id,
    name,
    className,
    disabled,
    value,
    valueState: _valueState,
    valueStateMessage: _valueStateMessage,
    accessibleName,
    style,
    'data-cy': dataCy,
    'data-name': dataName,
    'data-testid': dataTestId,
    onChange,
    children,
  },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-label={accessibleName}
      className={cx(styles.select, className)}
      data-cy={dataCy}
      data-name={dataName}
      data-testid={dataTestId}
      data-value-state={_valueState}
      disabled={disabled}
      id={id}
      name={name}
      style={style}
      value={value}
      onChange={onChange}
    >
      {children}
    </select>
  );
});
