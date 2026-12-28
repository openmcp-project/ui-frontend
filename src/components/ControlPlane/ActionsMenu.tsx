import { MouseEvent, useRef, useState } from 'react';

import { Button } from '../Ui/Button';
import type {} from '@ui5/webcomponents-react';
import { Menu, MenuItem, type MenuHandle } from '../Ui/Menu';

export type ActionItem<T> = {
  key: string;
  text: string;
  icon?: string;
  disabled?: boolean;
  onClick: (item: T) => void;
  tooltip?: string;
};

export type ActionsMenuProps<T> = {
  item: T;
  actions: ActionItem<T>[];
};

export function ActionsMenu<T>({ item, actions }: ActionsMenuProps<T>) {
  const popoverRef = useRef<MenuHandle>(null);
  const [open, setOpen] = useState(false);

  const handleOpenerClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (popoverRef.current && e.currentTarget) {
      popoverRef.current.opener = e.currentTarget as unknown as HTMLElement;
      setOpen((prev) => !prev);
    }
  };

  return (
    <>
      <Button icon="overflow" design="Transparent" data-testid="ActionsMenu-opener" onClick={handleOpenerClick} />
      <Menu
        ref={popoverRef}
        open={open}
        data-testid="ActionsMenu"
        onClose={() => setOpen(false)}
        onItemClick={(event) => {
          const element = event.detail.item as HTMLElement & { disabled?: boolean };
          const actionKey = element.dataset.actionKey;
          const action = actions.find((a) => a.key === actionKey);
          if (action && !action.disabled) {
            action.onClick(item);
          }
          setOpen(false);
        }}
      >
        {actions.map((a) => (
          <MenuItem
            key={a.key}
            text={a.text}
            icon={a.icon}
            data-action-key={a.key}
            disabled={a.disabled}
            tooltip={a.tooltip}
          />
        ))}
      </Menu>
    </>
  );
}
