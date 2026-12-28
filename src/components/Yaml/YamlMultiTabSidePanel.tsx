import { CheckBox, Tab, TabContainer } from '@ui5/webcomponents-react';
import { Panel } from '../Ui/Panel';
import { Toolbar, ToolbarButton, ToolbarSpacer } from '../Ui/Toolbar';
import { Button } from '../Ui/Button';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parse, stringify } from 'yaml';

import IllustratedError from '../Shared/IllustratedError.tsx';
import Loading from '../Shared/Loading.tsx';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard.ts';
import { useSplitter } from '../Splitter/SplitterContext.tsx';
import { removeManagedFieldsAndFilterData, Resource } from '../../utils/removeManagedFieldsAndFilterData.ts';
import { useCrossplaneYamlQuery } from '../../spaces/mcp/hooks/useCrossplaneYamlQuery.ts';
import { useEsoYamlQuery } from '../../spaces/mcp/hooks/useEsoYamlQuery.ts';
import { useFluxYamlQuery } from '../../spaces/mcp/hooks/useFluxYamlQuery.ts';
import { useKroYamlQuery } from '../../spaces/mcp/hooks/useKroYamlQuery.ts';
import { useLandscaperYamlQuery } from '../../spaces/mcp/hooks/useLandscaperYamlQuery.ts';
import { useOcmYamlQuery } from '../../spaces/mcp/hooks/useOcmYamlQuery.ts';
import { useYamlQuery } from '../../spaces/mcp/hooks/useYamlQuery.ts';
import { ControlPlaneYamlQuery, McpYamlQuery } from './YamlSidePanelWithLoader.tsx';
import { downloadYamlFile } from './downloadYamlFile.ts';
import { YamlBlock } from './YamlBlock.tsx';
import type { McpComponentKind } from './YamlViewButton.tsx';
import type { ServiceKey } from '../../spaces/controlPlaneV2/helpers/controlPlaneV2Services.ts';
import styles from './YamlMultiTabSidePanel.module.css';
import { FlexBox } from '../Ui/FlexBox';

export type MultiTabKey = 'controlplane' | McpComponentKind;

export interface ServiceTabDef {
  yamlComponent: McpComponentKind;
  serviceKey: ServiceKey;
  label: string;
}

export interface YamlMultiTabSidePanelProps {
  initialTab: MultiTabKey;
  mcpName: string;
  mcpNamespace: string;
  resourceType: 'controlplanes' | 'managedcontrolplanes';
  serviceTabs: ServiceTabDef[];
  onEditControlPlane?: () => void;
  onEditService?: (serviceKey: ServiceKey) => void;
}

function tryParse(yaml: string | null): Resource | null {
  if (!yaml) return null;
  try {
    return parse(yaml) as Resource;
  } catch {
    return null;
  }
}

export function YamlMultiTabSidePanel({
  initialTab,
  mcpName,
  mcpNamespace,
  resourceType,
  serviceTabs,
  onEditControlPlane,
  onEditService,
}: YamlMultiTabSidePanelProps) {
  const { t } = useTranslation();
  const { closeAside } = useSplitter();
  const { copyToClipboard } = useCopyToClipboard();
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  const [activeTab, setActiveTab] = useState<MultiTabKey>(initialTab);
  const [showOnlyImportantData, setShowOnlyImportantData] = useState(true);

  // When the caller passes a new initialTab (e.g. user clicks a different service icon
  // while the panel is already open), sync the active tab without remounting.
  if (prevInitialTab !== initialTab) {
    setPrevInitialTab(initialTab);
    setActiveTab(initialTab);
  }

  const isInstalled = (component: McpComponentKind) => serviceTabs.some((s) => s.yamlComponent === component);

  // All hooks called unconditionally; non-installed services are skipped.
  const mcpYaml = useYamlQuery(
    McpYamlQuery,
    (d) => d.core_openmcp_cloud?.v1alpha1?.ManagedControlPlaneYaml,
    mcpName,
    mcpNamespace,
    resourceType !== 'managedcontrolplanes',
  );
  const cpYaml = useYamlQuery(
    ControlPlaneYamlQuery,
    (d) => d.core_open_control_plane_io?.v2alpha1?.ControlPlaneYaml,
    mcpName,
    mcpNamespace,
    resourceType !== 'controlplanes',
  );
  const controlPlaneData = resourceType === 'controlplanes' ? cpYaml : mcpYaml;

  const crossplane = useCrossplaneYamlQuery(mcpName, mcpNamespace, !isInstalled('crossplane'));
  const flux = useFluxYamlQuery(mcpName, mcpNamespace, !isInstalled('flux'));
  const landscaper = useLandscaperYamlQuery(mcpName, mcpNamespace, !isInstalled('landscaper'));
  const eso = useEsoYamlQuery(mcpName, mcpNamespace, !isInstalled('eso'));
  const ocm = useOcmYamlQuery(mcpName, mcpNamespace, !isInstalled('ocm'));
  const kro = useKroYamlQuery(mcpName, mcpNamespace, !isInstalled('kro'));

  type TabData = Pick<typeof crossplane, 'yaml' | 'isLoading' | 'error'>;
  const noData: TabData = { yaml: null, isLoading: false, error: undefined };
  const serviceDataMap: Record<McpComponentKind, TabData> = {
    crossplane,
    flux,
    landscaper,
    eso,
    ocm,
    kro,
    'metrics-operator': noData,
  };

  const activeData: TabData = activeTab === 'controlplane' ? controlPlaneData : serviceDataMap[activeTab];

  const activeResource = useMemo(() => tryParse(activeData.yaml), [activeData.yaml]);

  const displayedYaml = useMemo(() => {
    if (!activeResource) return '';
    return stringify(removeManagedFieldsAndFilterData(activeResource, showOnlyImportantData));
  }, [activeResource, showOnlyImportantData]);

  const filename = useMemo(() => {
    if (activeTab === 'controlplane') {
      return `${mcpNamespace}_${resourceType}_${mcpName}`;
    }
    if (activeResource) {
      return `${activeResource.kind ?? activeTab}_${activeResource.metadata?.name ?? mcpName}`;
    }
    return `${activeTab}_${mcpName}`;
  }, [activeTab, activeResource, mcpName, mcpNamespace, resourceType]);

  return (
    <div className={styles.panelWrapper}>
      <Panel
        className={styles.panel}
        fixed
        header={
          <Toolbar>
            {activeTab === 'controlplane' && onEditControlPlane && (
              <Button
                icon="edit"
                design="Transparent"
                data-testid="controlplane-yaml-edit-button"
                onClick={onEditControlPlane}
              >
                {t('buttons.edit')}
              </Button>
            )}
            {activeTab !== 'controlplane' &&
              onEditService &&
              (() => {
                const activeServiceTab = serviceTabs.find((s) => s.yamlComponent === activeTab);
                return activeServiceTab ? (
                  <Button
                    icon="edit"
                    design="Transparent"
                    data-testid="service-yaml-edit-button"
                    onClick={() => onEditService(activeServiceTab.serviceKey)}
                  >
                    {t('buttons.edit')}
                  </Button>
                ) : null;
              })()}
            <ToolbarSpacer />
            <ToolbarButton
              overflowPriority="NeverOverflow"
              design="Transparent"
              icon="decline"
              data-testid="yaml-close-button"
              onClick={closeAside}
            />
          </Toolbar>
        }
      >
        <div className={styles.content}>
          <TabContainer
            collapsed
            className={styles.tabBar}
            data-testid="yaml-multi-tab-bar"
            onTabSelect={(e) => {
              const key = e.detail.tab.dataset.tabKey as MultiTabKey | undefined;
              if (key) setActiveTab(key);
            }}
          >
            <Tab
              data-tab-key="controlplane"
              data-testid="yaml-tab-controlplane"
              selected={activeTab === 'controlplane'}
              text={t('Entities.ManagedControlPlane')}
            />
            {serviceTabs.map((tab) => (
              <Tab
                key={tab.yamlComponent}
                data-tab-key={tab.yamlComponent}
                data-testid={`yaml-tab-${tab.yamlComponent}`}
                selected={activeTab === tab.yamlComponent}
                text={tab.label}
              />
            ))}
          </TabContainer>

          <div className={styles.tabContent}>
            {activeData.isLoading && <Loading />}
            {!activeData.isLoading && (activeData.error || !activeResource) && (
              <IllustratedError details={t('common.cannotLoadData')} />
            )}
            {!activeData.isLoading && !activeData.error && activeResource && (
              <div className={styles.viewContent}>
                <FlexBox alignItems="Center" justifyContent="SpaceBetween" className={styles.viewActions}>
                  <CheckBox
                    checked={showOnlyImportantData}
                    text={t('yaml.showOnlyImportant')}
                    onChange={() => setShowOnlyImportantData((v) => !v)}
                  />
                  <FlexBox gap={8}>
                    <Button
                      design="Transparent"
                      icon="copy"
                      data-testid="yaml-copy-button"
                      onClick={() => copyToClipboard(displayedYaml)}
                    >
                      {t('buttons.copy')}
                    </Button>
                    <Button
                      design="Transparent"
                      icon="download"
                      data-testid="yaml-download-button"
                      onClick={() => downloadYamlFile(displayedYaml, filename)}
                    >
                      {t('buttons.download')}
                    </Button>
                  </FlexBox>
                </FlexBox>
                <div className={styles.viewEditor}>
                  <YamlBlock actions={[]} filename={filename} size="fill" value={displayedYaml} />
                </div>
              </div>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
