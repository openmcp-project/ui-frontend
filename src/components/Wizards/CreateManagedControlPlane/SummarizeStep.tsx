import { useTranslation } from 'react-i18next';
import { List, ListItemStandard } from '@ui5/webcomponents-react';
import { getSelectedComponents } from '../../ComponentsSelection/ComponentsSelectionContainer.tsx';
import { ComponentsListItem } from '../../../lib/api/types/crate/createManagedControlPlane.ts';

import { UseFormWatch } from 'react-hook-form';
import { CreateDialogProps } from '../../Dialogs/CreateWorkspaceDialogContainer.tsx';

import styles from './SummarizeStep.module.css';
interface SummarizeStepProps {
  watch: UseFormWatch<CreateDialogProps>;
  projectName: string;
  workspaceName: string;
  componentsList?: ComponentsListItem[];
}

export const SummarizeStep: React.FC<SummarizeStepProps> = ({ watch, projectName, workspaceName, componentsList }) => {
  const { t } = useTranslation();
  return (
    <div className={styles.wrapper}>
      <List headerText={t('common.metadata')}>
        <ListItemStandard text={t('common.name')} additionalText={watch('name')} />
        <ListItemStandard text={t('common.displayName')} additionalText={watch('displayName')} />
        <ListItemStandard
          text={t('CreateProjectWorkspaceDialog.chargingTargetLabel')}
          additionalText={watch('chargingTarget')}
        />
        <ListItemStandard text={t('common.namespace')} additionalText={`${projectName}--ws-${workspaceName}`} />
      </List>
      <br />
      <List headerText={t('common.members')}>
        {watch('members').map((member) => (
          <ListItemStandard key={member.name} text={member.name} additionalText={member.roles?.[0]} />
        ))}
      </List>
      <br />
      <List headerText={t('common.components')}>
        {getSelectedComponents(componentsList ?? []).map((component) => (
          <ListItemStandard key={component.name} text={component.name} additionalText={component.selectedVersion} />
        ))}
      </List>
    </div>
  );
};
