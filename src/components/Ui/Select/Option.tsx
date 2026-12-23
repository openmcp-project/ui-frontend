/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type ReactNode } from 'react';

export interface OptionProps {
  value?: string;
  selected?: boolean;
  disabled?: boolean;
  className?: string;
  additionalText?: string;
  children?: ReactNode;
  [key: `data-${string}`]: string | undefined;
}

export function Option({
  value,
  selected,
  disabled,
  className,
  additionalText: _additionalText,
  children,
  ...rest
}: OptionProps) {
  return (
    <option className={className} disabled={disabled} selected={selected} value={value} {...rest}>
      {children}
    </option>
  );
}
