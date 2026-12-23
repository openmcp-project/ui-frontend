import '@ui5/webcomponents-icons/dist/globe';
import { CheckBox, CheckBoxDomRef, Ui5CustomEvent } from '@ui5/webcomponents-react';
import { MessageStrip } from '../../Ui/MessageStrip';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './StaticEgressIpCheckBox.module.css';
import { FlexBox } from '../../Ui/FlexBox';
import { Icon } from '../../Ui/Icon';
import { Text } from '../../Ui/Text';

interface StaticEgressIpCheckBoxProps {
  checked: boolean;
  /** Set when the ControlPlane already has a reserved IP — the platform ignores a later opt-out. */
  locked?: boolean;
  onChange: (checked: boolean) => void;
}

export const StaticEgressIpCheckBox: FC<StaticEgressIpCheckBoxProps> = ({ checked, locked = false, onChange }) => {
  const { t } = useTranslation();

  return (
    <div className={styles.container}>
      <FlexBox alignItems="Center" gap={12} className={styles.iconRow}>
        <Icon name="globe" className={styles.icon} accessibleName={t('StaticEgressIp.label')} />
        <CheckBox
          checked={checked}
          disabled={locked}
          text={t('StaticEgressIp.checkboxLabel')}
          data-testid="static-egress-ip-checkbox"
          onChange={(e: Ui5CustomEvent<CheckBoxDomRef>) => onChange(e.target.checked)}
        />
      </FlexBox>
      {locked ? (
        <Text className={styles.hint}>{t('StaticEgressIp.lockedHint')}</Text>
      ) : (
        <MessageStrip design="Critical" hideCloseButton className={styles.warningStrip}>
          {t('StaticEgressIp.checkboxHint')}
        </MessageStrip>
      )}
    </div>
  );
};
