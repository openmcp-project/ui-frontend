import { Tab, TabContainer } from '@ui5/webcomponents-react';
import { Button } from '../../Ui/Button';
import { FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { stringify } from 'yaml';

import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard.ts';
import {
  buildServiceResource,
  ControlPlaneV2ServiceDef,
  ServiceKey,
} from '../../../spaces/controlPlaneV2/helpers/controlPlaneV2Services.ts';
import { ServiceSelection } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import { buildYamlFilename } from '../../Yaml/buildYamlFilename.ts';
import { downloadYamlFile } from '../../Yaml/downloadYamlFile.ts';
import { YamlResourceEditorSchemaLoader } from '../../Yaml/YamlResourceEditorSchemaLoader.tsx';
import { YamlBlock } from '../../Yaml/YamlBlock.tsx';
import { YamlDiff } from '../../Yaml/YamlDiff.tsx';
import { type ServicesActiveTab as ActiveTab } from './ServicesYamlPreview.tsx';
import styles from './SummarizeYamlPreview.module.css';
import { FlexBox } from '../../Ui/FlexBox';

interface SummarizeYamlPreviewProps {
  cpYamlString: string;
  cpOriginalYamlString?: string;
  cpApiVersion: string;
  cpApiGroupName: string;
  cpFilename: string;
  isEditMode: boolean;
  services: ServiceSelection;
  visibleServices: ControlPlaneV2ServiceDef[];
  resourceName: string;
  resourceNamespace: string;
  /** When provided, the tab is controlled externally (bidirectional sync with the services step). */
  activeTab?: ActiveTab;
  onActiveTabChange?: (tab: ActiveTab) => void;
}

export const SummarizeYamlPreview: FC<SummarizeYamlPreviewProps> = ({
  cpYamlString,
  cpOriginalYamlString = '',
  cpApiVersion,
  cpApiGroupName,
  cpFilename,
  isEditMode,
  services,
  visibleServices,
  resourceName,
  resourceNamespace,
  activeTab: controlledActiveTab,
  onActiveTabChange,
}) => {
  const { t } = useTranslation();
  const { copyToClipboard } = useCopyToClipboard();
  const [internalActiveTab, setInternalActiveTab] = useState<ActiveTab>('controlplane');

  const activeTab = controlledActiveTab ?? internalActiveTab;
  const setActiveTab = (tab: ActiveTab) => {
    setInternalActiveTab(tab);
    onActiveTabChange?.(tab);
  };

  const selectedServices = useMemo(
    () => visibleServices.filter((s) => !!services[s.key]?.selected),
    [visibleServices, services],
  );

  const serviceYamlMap = useMemo(() => {
    const map = new Map<ServiceKey, string>();
    for (const { key } of selectedServices) {
      const entry = services[key];
      if (entry) {
        map.set(key, stringify(buildServiceResource(key, entry, resourceName, resourceNamespace)));
      }
    }
    return map;
  }, [selectedServices, services, resourceName, resourceNamespace]);

  const allYamlString = useMemo(() => {
    const parts = [cpYamlString, ...Array.from(serviceYamlMap.values())].filter(Boolean);
    return parts.join('\n---\n');
  }, [cpYamlString, serviceYamlMap]);

  const allFilename = `mcp_resources_${resourceNamespace}_${resourceName}`;

  const resolvedActiveTab: ActiveTab =
    activeTab === 'controlplane' || selectedServices.some((s) => s.key === activeTab) ? activeTab : 'controlplane';

  return (
    <div className={styles.container} data-testid="summarize-yaml-preview">
      <FlexBox justifyContent="End" gap={8} className={styles.actions}>
        <Button
          icon="copy"
          design="Transparent"
          data-testid="summarize-yaml-copy"
          onClick={() => copyToClipboard(allYamlString)}
        >
          {t('buttons.copy')}
        </Button>
        <Button
          icon="download"
          design="Transparent"
          data-testid="summarize-yaml-download"
          onClick={() => downloadYamlFile(allYamlString, allFilename)}
        >
          {t('buttons.download')}
        </Button>
      </FlexBox>
      <TabContainer
        collapsed
        className={styles.tabs}
        data-testid="summarize-yaml-tabs"
        onTabSelect={(e) => {
          const key = e.detail.tab.dataset.tabKey as ActiveTab | undefined;
          if (key) setActiveTab(key);
        }}
      >
        <Tab
          text={t('Entities.ManagedControlPlane')}
          selected={resolvedActiveTab === 'controlplane'}
          data-tab-key="controlplane"
          data-testid="summarize-yaml-tab-controlplane"
        />
        {selectedServices.map(({ key, labelKey }) => (
          <Tab
            key={key}
            text={t(labelKey)}
            selected={resolvedActiveTab === key}
            data-tab-key={key}
            data-testid={`summarize-yaml-tab-${key}`}
          />
        ))}
      </TabContainer>
      <div className={styles.content} data-testid={`summarize-yaml-content-${resolvedActiveTab}`}>
        {resolvedActiveTab === 'controlplane' ? (
          isEditMode ? (
            <YamlDiff originalYaml={cpOriginalYamlString} modifiedYaml={cpYamlString} />
          ) : (
            <YamlResourceEditorSchemaLoader
              apiGroupName={cpApiGroupName}
              apiVersion={cpApiVersion}
              yamlString={cpYamlString}
              filename={cpFilename}
              isEdit={false}
              kind="managedcontrolplane"
            />
          )
        ) : (
          <YamlBlock
            value={serviceYamlMap.get(resolvedActiveTab as ServiceKey) ?? ''}
            filename={buildYamlFilename(
              visibleServices.find((s) => s.key === resolvedActiveTab)?.kind ?? '',
              resourceName,
            )}
            size="fill"
            actions={[]}
          />
        )}
      </div>
    </div>
  );
};
