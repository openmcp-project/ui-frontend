/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type MouseEvent } from 'react';

import cx from 'clsx';

import { Button, type ButtonDesign, type ButtonProps } from './Button.tsx';
import styles from './Button.module.css';

export interface ToggleButtonProps extends Omit<ButtonProps, 'onClick'> {
  pressed?: boolean;
  onClick?: (event: MouseEvent<HTMLButtonElement>, pressed: boolean) => void;
}

export function ToggleButton({ pressed = false, onClick, className, design, ...rest }: ToggleButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event, !pressed);
  };

  const effectiveDesign: ButtonDesign = design ?? 'Default';

  return (
    <Button
      {...rest}
      aria-pressed={pressed}
      className={cx(pressed && styles.pressed, className)}
      design={effectiveDesign}
      onClick={handleClick}
    />
  );
}
