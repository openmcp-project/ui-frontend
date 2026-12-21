import { Tab, TabContainer } from '@ui5/webcomponents-react';
import { Button } from '../../Ui/Button';
import IllustrationMessageType from '@ui5/webcomponents-fiori/dist/types/IllustrationMessageType.js';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { stringify } from 'yaml';
import {
  buildServiceResource,
  ControlPlaneV2ServiceDef,
  ServiceKey,
} from '../../../spaces/controlPlaneV2/helpers/controlPlaneV2Services.ts';
import { ServiceSelection } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard.ts';
import { buildYamlFilename } from '../../Yaml/buildYamlFilename.ts';
import { downloadYamlFile } from '../../Yaml/downloadYamlFile.ts';
import { YamlBlock } from '../../Yaml/YamlBlock.tsx';
import { YamlDiff } from '../../Yaml/YamlDiff.tsx';
import { YamlResourceEditorSchemaLoader } from '../../Yaml/YamlResourceEditorSchemaLoader.tsx';
import { IllustratedBanner } from '../../Ui/IllustratedBanner/IllustratedBanner.tsx';
import { UseCustomResourceDefinitionQueryResult } from '../../../hooks/useCustomResourceDefinitionQuery.ts';
import styles from './ServicesYamlPreview.module.css';
import { FlexBox } from '../../Ui/FlexBox';

export type ServicesActiveTab = 'controlplane' | ServiceKey;

interface ServicesYamlPreviewProps {
  services: ServiceSelection;
  visibleServices: ControlPlaneV2ServiceDef[];
  activeTab: ServicesActiveTab;
  resourceName: string;
  resourceNamespace: string;
  cpYamlString: string;
  cpOriginalYamlString?: string;
  cpApiVersion: string;
  cpApiGroupName: string;
  cpFilename: string;
  isEditMode: boolean;
  onActiveTabChange: (key: ServicesActiveTab) => void;
  cpCrdQueryResult?: Pick<UseCustomResourceDefinitionQueryResult, 'schema' | 'isResolvingKind' | 'isLoadingSchema'>;
}

export function ServicesYamlPreview({
  services,
  visibleServices,
  activeTab,
  resourceName,
  resourceNamespace,
  cpYamlString,
  cpOriginalYamlString = '',
  cpApiVersion,
  cpApiGroupName,
  cpFilename,
  isEditMode,
  onActiveTabChange,
  cpCrdQueryResult,
}: ServicesYamlPreviewProps) {
  const { t } = useTranslation();
  const { copyToClipboard } = useCopyToClipboard();

  const selectedServices = useMemo(
    () => visibleServices.filter((s) => !!services[s.key]?.selected),
    [visibleServices, services],
  );

  // Only selected services appear as tabs; resolvedActiveTab falls back to 'controlplane' for unselected/unknown keys.
  const resolvedActiveTab: ServicesActiveTab =
    activeTab === 'controlplane' || selectedServices.some((s) => s.key === activeTab) ? activeTab : 'controlplane';

  const activeDef = visibleServices.find((s) => s.key === resolvedActiveTab);

  const serviceYamlString = useMemo(() => {
    if (resolvedActiveTab === 'controlplane' || !activeDef) return '';
    const entry = services[activeDef.key];
    return entry?.selected
      ? stringify(buildServiceResource(activeDef.key, entry, resourceName, resourceNamespace))
      : '';
  }, [resolvedActiveTab, activeDef, services, resourceName, resourceNamespace]);

  const allYamlString = useMemo(() => {
    const parts = [
      cpYamlString,
      ...selectedServices
        .map((s) => {
          const entry = services[s.key];
          return entry ? stringify(buildServiceResource(s.key, entry, resourceName, resourceNamespace)) : '';
        })
        .filter(Boolean),
    ];
    return parts.join('\n---\n');
  }, [cpYamlString, selectedServices, services, resourceName, resourceNamespace]);

  const allFilename = `mcp_resources_${resourceNamespace}_${resourceName}`;
  const serviceFilename = activeDef ? buildYamlFilename(activeDef.kind, resourceName) : '';

  return (
    <div className={styles.container} data-testid="services-yaml-preview">
      <FlexBox justifyContent="End" gap={8} className={styles.actions}>
        <Button
          icon="copy"
          design="Transparent"
          data-testid="services-yaml-copy"
          onClick={() => copyToClipboard(allYamlString)}
        >
          {t('buttons.copy')}
        </Button>
        <Button
          icon="download"
          design="Transparent"
          data-testid="services-yaml-download"
          onClick={() => downloadYamlFile(allYamlString, allFilename)}
        >
          {t('buttons.download')}
        </Button>
      </FlexBox>
      <TabContainer
        collapsed
        className={styles.tabs}
        data-testid="services-yaml-tabs"
        onTabSelect={(e) => {
          const key = e.detail.tab.dataset.tabKey as ServicesActiveTab | undefined;
          if (key) onActiveTabChange(key);
        }}
      >
        <Tab
          data-tab-key="controlplane"
          data-testid="services-yaml-tab-controlplane"
          selected={resolvedActiveTab === 'controlplane'}
          text={t('Entities.ManagedControlPlane')}
        />
        {selectedServices.map(({ key, labelKey }) => (
          <Tab
            key={key}
            data-tab-key={key}
            data-testid={`services-yaml-tab-${key}`}
            selected={resolvedActiveTab === key}
            text={t(labelKey)}
          />
        ))}
      </TabContainer>
      <div className={styles.editor} data-testid={`services-yaml-content-${resolvedActiveTab}`}>
        {resolvedActiveTab === 'controlplane' ? (
          isEditMode ? (
            <YamlDiff absolutePosition modifiedYaml={cpYamlString} originalYaml={cpOriginalYamlString} />
          ) : (
            <YamlResourceEditorSchemaLoader
              apiGroupName={cpApiGroupName}
              apiVersion={cpApiVersion}
              crdQueryResult={cpCrdQueryResult}
              filename={cpFilename}
              isEdit={false}
              kind="managedcontrolplane"
              yamlString={cpYamlString}
            />
          )
        ) : serviceYamlString ? (
          <YamlBlock actions={[]} filename={serviceFilename} size="fill" value={serviceYamlString} />
        ) : (
          <IllustratedBanner
            compact
            illustrationName={IllustrationMessageType.NoData}
            subtitle={t('ServiceSelectionStep.yamlPreviewNotSelectedSubtitle')}
            title={t('ServiceSelectionStep.yamlPreviewNotSelectedTitle', { service: t(activeDef?.labelKey ?? '') })}
          />
        )}
      </div>
    </div>
  );
}
