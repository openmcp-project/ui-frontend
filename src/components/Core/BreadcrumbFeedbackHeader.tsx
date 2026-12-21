import { Menu, MenuItem } from '@ui5/webcomponents-react';
import { Button } from '../Ui/Button';

import { useTranslation } from 'react-i18next';
import { useId, useState } from 'react';
import { useAuthOnboarding } from '../../spaces/onboarding/auth/AuthContextOnboarding.tsx';
import { SearchParamToggleVisibility } from '../Helper/FeatureToggleExistance.tsx';
import { PathAwareBreadcrumbs } from './PathAwareBreadcrumbs/PathAwareBreadcrumbs.tsx';
import { FlexBox, FlexBoxAlignItems } from '../Ui/FlexBox';

export function BreadcrumbFeedbackHeader() {
  return (
    <FlexBox alignItems={FlexBoxAlignItems.Center}>
      <PathAwareBreadcrumbs />
      <SearchParamToggleVisibility
        shouldBeVisible={(params) => {
          if (params === undefined) return false;
          if (params.get('showHeaderBar') === null) return false;
          return params?.get('showHeaderBar') === 'false';
        }}
      >
        <LogoutMenu />
      </SearchParamToggleVisibility>
    </FlexBox>
  );
}

function LogoutMenu() {
  const auth = useAuthOnboarding();
  const { t } = useTranslation();
  const openerId = useId();

  const [menuIsOpen, setMenuIsOpen] = useState(false);
  return (
    <>
      <Button
        id={openerId}
        icon="menu2"
        onClick={() => {
          setMenuIsOpen(true);
        }}
      />
      <Menu
        opener={openerId}
        open={menuIsOpen}
        onClose={() => {
          setMenuIsOpen(false);
        }}
      >
        <MenuItem
          icon="log"
          text={t('ShellBar.signOutButton')}
          onClick={async () => {
            setMenuIsOpen(false);
            await auth.logout();
          }}
        />
      </Menu>
    </>
  );
}
