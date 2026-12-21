import { Icon } from '@ui5/webcomponents-react';
import { Button } from '../../Ui/Button';
import { FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { McpV2Input, ServiceSelection } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import {
  resolveServiceMutationAction,
  ServiceMutationAction,
} from '../../../spaces/mcp/utils/resolveServiceMutationAction.ts';
import { formatDecodedRoleRef } from '../../../lib/api/types/shared/clusterRoles.ts';
import styles from '../CreateManagedControlPlane/SummarizeStep.module.css';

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
  initialServices?: InitialServiceState;
  initialCrossplaneProviders?: CrossplaneProviderSnapshot[];
  onEditStep?: (step: 'metadata' | 'members' | 'componentSelection') => void;
}

function actionToClassName(action: ServiceMutationAction, isEditMode: boolean): string | undefined {
  if (!isEditMode) return undefined;
  if (action === 'create') return styles.addedItem;
  if (action === 'delete') return styles.removedItem;
  return undefined;
}

function actionToIcon(action: ServiceMutationAction, isEditMode: boolean): string {
  if (!isEditMode) return 'feeder-arrow';
  if (action === 'create') return 'add';
  if (action === 'delete') return 'decline';
  return 'feeder-arrow';
}

export const SummarizeStepV2: FC<SummarizeStepProps> = ({
  rawInput,
  services,
  isEditMode = false,
  initialServices,
  initialCrossplaneProviders,
  onEditStep,
}) => {
  const { t } = useTranslation();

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
      <div className={styles.sectionStack}>
        <div className={styles.coloredList}>
          <div className={styles.coloredListHeader}>
            <span>{t('common.metadata')}</span>
            {onEditStep && (
              <Button
                icon="edit"
                design="Transparent"
                accessibleName={t('buttons.edit')}
                onClick={() => onEditStep('metadata')}
              />
            )}
          </div>
          <div role="list" aria-label={t('common.metadata')}>
            <div role="listitem" className={styles.coloredListItem}>
              <span className={styles.coloredListItemText}>{t('common.name')}</span>
              <span className={styles.coloredListItemValue}>{rawInput.name}</span>
            </div>
            {rawInput.displayName && (
              <div role="listitem" className={styles.coloredListItem} data-testid="display-name-summary">
                <span className={styles.coloredListItemText}>{t('common.displayName')}</span>
                <span className={styles.coloredListItemValue}>{rawInput.displayName}</span>
              </div>
            )}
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
            <div className={styles.coloredListHeader}>
              <span>{t('common.members')}</span>
              {onEditStep && (
                <Button
                  icon="edit"
                  design="Transparent"
                  accessibleName={t('buttons.edit')}
                  onClick={() => onEditStep('members')}
                />
              )}
            </div>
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
              <div className={styles.coloredListHeader}>
                <span>{provider.name}</span>
                {onEditStep && (
                  <Button
                    icon="edit"
                    design="Transparent"
                    accessibleName={t('buttons.edit')}
                    onClick={() => onEditStep('members')}
                  />
                )}
              </div>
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
              <div className={styles.coloredListHeader}>
                <span>{t('ServiceSelectionStep.stepTitle')}</span>
                {onEditStep && (
                  <Button
                    icon="edit"
                    design="Transparent"
                    accessibleName={t('buttons.edit')}
                    onClick={() => onEditStep('componentSelection')}
                  />
                )}
              </div>
              <div role="list" aria-label={t('ServiceSelectionStep.stepTitle')}>
                {serviceEntries.map(({ key, label, entry, action }) => (
                  <div
                    key={key}
                    role="listitem"
                    className={`${styles.coloredListItem} ${actionToClassName(action, isEditMode) ?? ''}`.trim()}
                  >
                    <Icon name={actionToIcon(action, isEditMode)} />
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
                        className={`${styles.coloredListItem} ${actionToClassName(action, isEditMode) ?? ''}`.trim()}
                      >
                        <Icon name={actionToIcon(action, isEditMode)} />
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
    </div>
  );
};
