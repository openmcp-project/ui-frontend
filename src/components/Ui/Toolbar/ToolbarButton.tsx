/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { type MouseEventHandler } from 'react';

import { Button, type ButtonDesign } from '../Button';

export interface ToolbarButtonProps {
  className?: string;
  design?: ButtonDesign;
  disabled?: boolean;
  icon?: string;
  overflowPriority?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  text?: string;
  tooltip?: string;
}

export function ToolbarButton({
  className,
  design,
  disabled,
  icon,
  overflowPriority: _overflowPriority,
  onClick,
  text,
  tooltip,
}: ToolbarButtonProps) {
  return (
    <Button className={className} design={design} disabled={disabled} icon={icon} tooltip={tooltip} onClick={onClick}>
      {text}
    </Button>
  );
}
