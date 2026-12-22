import { Ui5CustomEvent, LinkDomRef } from '@ui5/webcomponents-react';
import { Button } from '../Ui/Button';

import { MouseEvent, useState, useRef } from 'react';
import PopoverPlacement from '@ui5/webcomponents/dist/types/PopoverPlacement.js';
import type { ControlPlaneStatusCondition } from '../../lib/api/types/crate/controlPlanes.ts';

import { LinkClickEventDetail } from '@ui5/webcomponents/dist/Link.js';
import { ConditionMessageItem } from '../ControlPlane/ConditionMessageItem.tsx';
import { ConditionsMessageListView } from '../ControlPlane/ConditionsMessageListView.tsx';
import { Icon } from '../Ui/Icon';
import { ResponsivePopover, type PopoverHandle } from '../Ui/Popover';
export interface ConditionsViewButtonProps {
  isOk: boolean;
  conditions: ControlPlaneStatusCondition[];
}
export const ConditionsViewButton = ({ isOk, conditions }: ConditionsViewButtonProps) => {
  const popoverRef = useRef<PopoverHandle>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const handleOpenerClick = (
    event: MouseEvent<HTMLButtonElement> | Ui5CustomEvent<LinkDomRef, LinkClickEventDetail>,
  ) => {
    if (popoverRef.current) {
      // Prefer explicit button ref as opener (works reliably); fall back to event.target
      (popoverRef.current as unknown as { opener: EventTarget | null }).opener = buttonRef.current ?? event.target;
      setOpen((prev) => !prev);
    }
  };
  const statusLabel = isOk ? 'View status: OK' : 'View status: Error';

  return (
    <span>
      <Button
        ref={buttonRef}
        design="Transparent"
        aria-label={statusLabel}
        title={statusLabel}
        onClick={handleOpenerClick}
      >
        <Icon design={isOk ? 'Positive' : 'Negative'} name={isOk ? 'sys-enter-2' : 'sys-cancel-2'} />
      </Button>

      <ResponsivePopover ref={popoverRef} open={open} placement={PopoverPlacement.Top} onClose={() => setOpen(false)}>
        {open && conditions.length > 1 && <ConditionsMessageListView conditions={conditions} />}
        {open && conditions.length === 1 && <ConditionMessageItem condition={conditions[0]} />}
      </ResponsivePopover>
    </span>
  );
};
