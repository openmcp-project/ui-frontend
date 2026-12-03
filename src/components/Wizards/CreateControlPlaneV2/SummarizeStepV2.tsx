import { Grid, Icon } from '@ui5/webcomponents-react';
import { FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { stringify } from 'yaml';
import {
  buildMcpV2GraphQLInput,
  stripEmptyAnnotations,
} from '../../../spaces/controlPlaneV2/helpers/controlPlaneV2GraphQLInput.ts';
import { McpV2Input, ServiceSelection } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import {
  resolveServiceMutationAction,
  ServiceMutationAction,
} from '../../../spaces/mcp/utils/resolveServiceMutationAction.ts';
import { formatDecodedRoleRef } from '../../../lib/api/types/shared/clusterRoles.ts';
import { parseResourceApiInfo } from '../../../utils/parseResourceApiInfo.ts';
import { Resource } from '../../../utils/removeManagedFieldsAndFilterData.ts';
import styles from '../CreateManagedControlPlane/SummarizeStep.module.css';
import { YamlDiff } from '../CreateManagedControlPlane/YamlDiff.tsx';
import YamlSummarize from '../CreateManagedControlPlane/YamlSummarize.tsx';

interface InitialServiceState {
  crossplane: boolean;
  flux: boolean;
  landscaper: boolean;
  externalSecretsOperator: boolean;
  ocm: boolean;
  kro: boolean;
  metricsOperator: boolean;
}

interface CrossplaneProviderSnapshot {
  name: string;
  version: string | null;
}

interface SummarizeStepProps {
  rawInput: McpV2Input;
  services?: ServiceSelection;
  isEditMode?: boolean;
  originalYamlString?: string;
  initialServices?: InitialServiceState;
  initialCrossplaneProviders?: CrossplaneProviderSnapshot[];
}

function actionToClassName(action: ServiceMutationAction): string | undefined {
  if (action === 'create') return styles.addedItem;
  if (action === 'delete') return styles.removedItem;
  return undefined;
}

function actionToIcon(action: ServiceMutationAction): string {
  if (action === 'create') return 'add';
  if (action === 'delete') return 'decline';
  return 'feeder-arrow';
}

export const SummarizeStepV2: FC<SummarizeStepProps> = ({
  rawInput,
  services,
  isEditMode = false,
  originalYamlString = '',
  initialServices,
  initialCrossplaneProviders,
}) => {
  const { t } = useTranslation();

  const { yamlString, apiGroupName, apiVersion } = useMemo(() => {
    const res = buildMcpV2GraphQLInput(rawInput);
    return {
      yamlString: stringify(stripEmptyAnnotations(res)),
      ...parseResourceApiInfo(res as unknown as Resource),
    };
  }, [rawInput]);

  const serviceEntries = useMemo(() => {
    if (!services) return [];

    const defs = [
      { key: 'crossplane' as const, label: t('ServiceSelectionStep.crossplane') },
      { key: 'flux' as const, label: t('ServiceSelectionStep.flux') },
      { key: 'landscaper' as const, label: t('ServiceSelectionStep.landscaper') },
      { key: 'externalSecretsOperator' as const, label: t('ServiceSelectionStep.externalSecretsOperator') },
      { key: 'ocm' as const, label: t('ServiceSelectionStep.ocm') },
      { key: 'kro' as const, label: t('ServiceSelectionStep.kro') },
      { key: 'metricsOperator' as const, label: t('ServiceSelectionStep.metricsOperator') },
    ];

    return defs
      .map(({ key, label }) => {
        const entry = services[key];
        const wasInstalled = initialServices?.[key] ?? false;
        const isSelected = entry?.selected ?? false;
        const action = resolveServiceMutationAction(isEditMode, wasInstalled, isSelected);
        if (action === 'skip') return null;
        return { key, label, entry, action };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [services, initialServices, isEditMode, t]);

  const crossplaneAction = useMemo(
    () =>
      resolveServiceMutationAction(isEditMode, initialServices?.crossplane ?? false, !!services?.crossplane?.selected),
    [isEditMode, initialServices?.crossplane, services?.crossplane?.selected],
  );

  const showProviders =
    crossplaneAction !== 'delete' && !!services?.crossplane?.selected && !!services.crossplane.providers?.length;

  const removedProviders = useMemo(() => {
    if (!isEditMode || !initialCrossplaneProviders || crossplaneAction === 'delete') return [];
    const currentNames = new Set((services?.crossplane?.providers ?? []).map((p) => p.name));
    return initialCrossplaneProviders.filter((p) => !currentNames.has(p.name));
  }, [isEditMode, initialCrossplaneProviders, crossplaneAction, services?.crossplane?.providers]);

  const members = rawInput.roleBindings.flatMap((rb) =>
    rb.subjects.map((subject) => ({
      ...subject,
      role: rb.roleRefs.map(formatDecodedRoleRef).join(', '),
    })),
  );

  return (
    <div className={styles.wrapper}>
      <Grid defaultSpan="XL6 L6 M6 S6">
        <div className={styles.sectionStack}>
          <div className={styles.coloredList}>
            <div className={styles.coloredListHeader}>{t('common.metadata')}</div>
            <div role="list" aria-label={t('common.metadata')}>
              <div role="listitem" className={styles.coloredListItem}>
                <span className={styles.coloredListItemText}>{t('common.name')}</span>
                <span className={styles.coloredListItemValue}>{rawInput.name}</span>
              </div>
              <div role="listitem" className={styles.coloredListItem} data-testid="display-name-summary">
                <span className={styles.coloredListItemText}>{t('common.displayName')}</span>
                <span className={styles.coloredListItemValue}>{rawInput.displayName}</span>
              </div>
              <div role="listitem" className={styles.coloredListItem}>
                <span className={styles.coloredListItemText}>{t('common.namespace')}</span>
                <span className={styles.coloredListItemValue}>{rawInput.namespace}</span>
              </div>
              {rawInput.staticEgressIp && (
                <div role="listitem" className={styles.coloredListItem}>
                  <span className={styles.coloredListItemText}>{t('StaticEgressIp.label')}</span>
                  <span className={styles.coloredListItemValue}>{t('StaticEgressIp.enabled')}</span>
                </div>
              )}
            </div>
          </div>
          {members.length > 0 && (
            <div className={styles.coloredList}>
              <div className={styles.coloredListHeader}>{t('common.members')}</div>
              <div role="list" aria-label={t('common.members')}>
                {members.map((subject) => (
                  <div
                    key={`${subject.kind}:${subject.name}:${subject.role}`}
                    role="listitem"
                    className={styles.coloredListItem}
                  >
                    <span className={styles.coloredListItemText}>{subject.name}</span>
                    <span className={styles.coloredListItemValue}>{`${subject.kind} · ${subject.role}`}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {rawInput.extraProviders.map((provider) => {
            const providerSubjects = provider.roleBindings.flatMap((rb) =>
              rb.subjects.map((subject) => ({
                ...subject,
                role: rb.roleRefs.map(formatDecodedRoleRef).join(', '),
              })),
            );
            if (providerSubjects.length === 0) return null;
            return (
              <div key={provider.name} className={styles.coloredList}>
                <div className={styles.coloredListHeader}>{provider.name}</div>
                <div role="list" aria-label={provider.name}>
                  {providerSubjects.map((subject) => (
                    <div
                      key={`${provider.name}:${subject.kind}:${subject.name}:${subject.role}`}
                      role="listitem"
                      className={styles.coloredListItem}
                    >
                      <span className={styles.coloredListItemText}>{subject.name}</span>
                      <span className={styles.coloredListItemValue}>{`${subject.kind} · ${subject.role}`}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {serviceEntries.length > 0 && (
            <>
              <div className={styles.coloredList}>
                <div className={styles.coloredListHeader}>{t('ServiceSelectionStep.stepTitle')}</div>
                <div role="list" aria-label={t('ServiceSelectionStep.stepTitle')}>
                  {serviceEntries.map(({ key, label, entry, action }) => (
                    <div
                      key={key}
                      role="listitem"
                      className={`${styles.coloredListItem} ${actionToClassName(action) ?? ''}`.trim()}
                    >
                      <Icon name={actionToIcon(action)} />
                      <span className={styles.coloredListItemText}>{label}</span>
                      <span className={styles.coloredListItemVersion}>
                        {entry?.version || t('ServiceSelectionStep.versionPlaceholder')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {(showProviders || removedProviders.length > 0) && (
                <div className={styles.coloredList}>
                  <div className={styles.coloredListHeader}>{t('ComponentInstallDialog.providers')}</div>
                  <div role="list" aria-label={t('ComponentInstallDialog.providers')}>
                    {(services?.crossplane?.providers ?? []).map((provider) => {
                      const wasInstalled = initialCrossplaneProviders?.some((p) => p.name === provider.name) ?? false;
                      const action = resolveServiceMutationAction(isEditMode, wasInstalled, true);
                      return (
                        <div
                          key={provider.name}
                          role="listitem"
                          className={`${styles.coloredListItem} ${actionToClassName(action) ?? ''}`.trim()}
                        >
                          <Icon name={actionToIcon(action)} />
                          <span className={styles.coloredListItemText}>{provider.name}</span>
                          <span className={styles.coloredListItemVersion}>
                            {provider.version || t('ServiceSelectionStep.versionPlaceholder')}
                          </span>
                        </div>
                      );
                    })}
                    {removedProviders.map((p) => (
                      <div
                        key={`removed-${p.name}`}
                        role="listitem"
                        className={`${styles.coloredListItem} ${styles.removedItem}`}
                      >
                        <Icon name="decline" />
                        <span className={styles.coloredListItemText}>{p.name}</span>
                        <span className={styles.coloredListItemVersion}>
                          {p.version || t('ServiceSelectionStep.versionPlaceholder')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        <div>
          {isEditMode ? (
            <YamlDiff originalYaml={originalYamlString} modifiedYaml={yamlString} absolutePosition />
          ) : (
            <YamlSummarize
              yamlString={yamlString}
              filename={`mcp_${rawInput.namespace}_${rawInput.name}`}
              apiVersion={apiVersion}
              apiGroupName={apiGroupName}
            />
          )}
        </div>
      </Grid>
    </div>
  );
};
