import { Tab, TabContainer } from '@ui5/webcomponents-react';
import { Button } from '../Ui/Button';
import { FC } from 'react';
import { useTranslation } from 'react-i18next';

import { useCopyToClipboard } from '../../hooks/useCopyToClipboard.ts';
import { downloadYamlFile } from '../Yaml/downloadYamlFile.ts';
import { YamlBlock } from '../Yaml/YamlBlock.tsx';
import { YamlDiff } from '../Yaml/YamlDiff.tsx';
import styles from './ProjectWorkspaceYamlPreview.module.css';
import { FlexBox } from '../Ui/FlexBox';

interface ProjectWorkspaceYamlPreviewProps {
  yamlString: string;
  filename: string;
  type: 'project' | 'workspace';
  isEditMode?: boolean;
  initialYaml?: string;
}

export const ProjectWorkspaceYamlPreview: FC<ProjectWorkspaceYamlPreviewProps> = ({
  yamlString,
  filename,
  type,
  isEditMode,
  initialYaml,
}) => {
  const { t } = useTranslation();
  const { copyToClipboard } = useCopyToClipboard();

  const tabLabel = type === 'project' ? t('Entities.Project') : t('Entities.Workspace');

  return (
    <div className={styles.container} data-testid="project-workspace-yaml-preview">
      <FlexBox justifyContent="End" gap={8} className={styles.actions}>
        <Button
          design="Transparent"
          icon="copy"
          data-testid="project-workspace-yaml-copy"
          onClick={() => copyToClipboard(yamlString)}
        >
          {t('buttons.copy')}
        </Button>
        <Button
          design="Transparent"
          icon="download"
          data-testid="project-workspace-yaml-download"
          onClick={() => downloadYamlFile(yamlString, filename)}
        >
          {t('buttons.download')}
        </Button>
      </FlexBox>
      <TabContainer collapsed className={styles.tabs}>
        <Tab selected text={tabLabel} />
      </TabContainer>
      <div className={styles.content}>
        {isEditMode && initialYaml !== undefined ? (
          <YamlDiff originalYaml={initialYaml} modifiedYaml={yamlString} />
        ) : (
          <YamlBlock actions={[]} filename={filename} size="fill" value={yamlString} />
        )}
      </div>
    </div>
  );
};
