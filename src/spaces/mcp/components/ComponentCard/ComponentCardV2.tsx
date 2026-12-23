import '@ui5/webcomponents-icons/dist/delete';
import '@ui5/webcomponents-icons/dist/edit';
import '@ui5/webcomponents-icons/dist/overflow';

import { Card, CardHeader } from '../../../../components/Ui/Card';
import { Button } from '../../../../components/Ui/Button';
import { clsx } from 'clsx';
import { MouseEvent, ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ClickBoundary } from '../../../../components/Ui/ClickBoundary/ClickBoundary.tsx';
import type { ControlPlaneStatusCondition } from '../../../../lib/api/types/crate/controlPlanes.ts';
import { getVersionDiff } from '../../../../utils/componentsVersions.ts';
import styles from './ComponentCard.module.css';
import { ComponentHealthPopoverButton } from './ComponentHealthPopoverButton.tsx';
import { Menu, type MenuHandle, MenuItem } from '../../../../components/Ui/Menu';

const prefixVersion = (version: string) => (version.includes('v') ? version : `v${version}`);

// Mirrors the backend's InstancePhase enum. The backend's `phase` field is typed as a plain
// string, not a strict enum, so these are the known values in practice, not an exhaustive set.
export enum InstancePhase {
  Ready = 'Ready',
  Progressing = 'Progressing',
  Terminating = 'Terminating',
}

// `(string & {})` keeps `phase` open to whatever raw string a resource actually reports (backends
// may report phases outside InstancePhase) while still surfacing the known values for autocomplete.
// `isLoading`/`hasError` describe the status *query* (not the resource itself), so the card can
// tell "we don't know yet" apart from a genuinely null phase and avoid defaulting either to "Ready".
export type ComponentCardV2Status =
  | { kind: 'uninstalled' }
  | {
      kind: 'installed';
      phase: InstancePhase | (string & {}) | null;
      conditions: ControlPlaneStatusCondition[];
      isLoading: boolean;
      hasError: boolean;
    };

export type ComponentPhaseVisualState = 'Positive' | 'Critical' | 'Negative' | 'Neutral';

export interface ComponentPhaseVisual {
  state: ComponentPhaseVisualState;
  icon: string;
}

// Intentionally separate from statusUtils.tsx's ReadyStatus-keyed mapping (MCP-level overall
// readiness) - this is per-component InstancePhase. See statusUtils.tsx for why these two
// vocabularies aren't unified.
export const PHASE_VISUALS: Record<InstancePhase, ComponentPhaseVisual> = {
  [InstancePhase.Ready]: { state: 'Positive', icon: 'accept' },
  [InstancePhase.Progressing]: { state: 'Critical', icon: 'synchronize' },
  [InstancePhase.Terminating]: { state: 'Negative', icon: 'delete' },
};

// A phase string the backend reports that isn't one of the known InstancePhase values (e.g. a
// future/unhandled phase) is treated as a warning rather than silently looking healthy. Also used
// for the status query erroring out, for the same reason.
export const UNRECOGNIZED_PHASE_VISUAL: ComponentPhaseVisual = { state: 'Neutral', icon: 'question-mark' };

// "We don't know yet" visual for a status query still in flight - distinct from any known or
// unrecognized backend phase.
export const LOADING_PHASE_VISUAL: ComponentPhaseVisual = { state: 'Neutral', icon: 'pending' };

export function getComponentPhaseVisual(phase: string | null): ComponentPhaseVisual {
  if (!phase) return UNRECOGNIZED_PHASE_VISUAL;
  if (phase in PHASE_VISUALS) return PHASE_VISUALS[phase as InstancePhase];
  return UNRECOGNIZED_PHASE_VISUAL;
}

export type ComponentCardV2Props = {
  name: string;
  description: string;
  logoImgSrc: string;
  status: ComponentCardV2Status;
  version?: string;
  latestVersion?: string;
  onNavigateToComponentSection?: () => void;
  onInstallButtonClick?: () => void;
  onEditButtonClick?: () => void;
  onDeleteButtonClick?: () => void;
  yamlViewButton?: ReactNode;
  'data-cy'?: string;
};

export function ComponentCardV2({
  name,
  description,
  logoImgSrc,
  status,
  version,
  latestVersion,
  onNavigateToComponentSection,
  onInstallButtonClick,
  onEditButtonClick,
  onDeleteButtonClick,
  yamlViewButton,
  'data-cy': dataCy = 'component-card',
}: ComponentCardV2Props) {
  const { t } = useTranslation();
  const menuRef = useRef<MenuHandle>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const isInstalled = status.kind !== 'uninstalled';
  const canNavigateToComponentDetails = isInstalled && !!onNavigateToComponentSection && !menuOpen;
  const prefixedVersion = version ? prefixVersion(version) : undefined;
  const hasActions = !!(onEditButtonClick || onDeleteButtonClick);

  const handleMenuOpenerClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.nativeEvent?.stopImmediatePropagation();
    if (menuRef.current && e.currentTarget) {
      menuRef.current.opener = e.currentTarget as HTMLElement;
      setMenuOpen((prev) => !prev);
    }
  };

  return (
    <Card
      data-cy={dataCy}
      header={
        <CardHeader
          titleText={name}
          avatar={<img alt="" className={styles.avatar} src={logoImgSrc} />}
          subtitleText={description}
          interactive={canNavigateToComponentDetails}
          additionalText={
            isInstalled && !latestVersion
              ? prefixedVersion
              : isInstalled
                ? undefined
                : t('ComponentCard.notInstalledLabel')
          }
          action={
            isInstalled && latestVersion ? (
              <span className={styles.versionWithUpgrade}>
                <span
                  className={
                    getVersionDiff(version ?? '', latestVersion) === 'major'
                      ? styles.updateHintMajor
                      : getVersionDiff(version ?? '', latestVersion) === 'minor'
                        ? styles.updateHintMinor
                        : styles.updateHintPatch
                  }
                  title={t('ComponentCard.updateAvailableTooltip', { version: latestVersion })}
                >
                  ↑ {latestVersion}
                </span>
                {prefixedVersion}
              </span>
            ) : undefined
          }
        />
      }
      className={canNavigateToComponentDetails ? styles.cardInteractive : styles.cardNoninteractive}
      onClick={canNavigateToComponentDetails ? onNavigateToComponentSection : undefined}
    >
      <div className={styles.cardContent}>
        <div
          className={clsx(
            styles.content,
            styles.contentTightBottom,
            canNavigateToComponentDetails ? styles.cardInteractive : styles.cardNoninteractive,
          )}
        >
          {isInstalled ? (
            <div data-cy="kpi-container" className={styles.kpiContainer}>
              <div className={styles.kpiContent}>
                {status.kind === 'installed' && (
                  <ComponentHealthPopoverButton
                    componentName={name}
                    phase={status.phase}
                    conditions={status.conditions}
                    isLoading={status.isLoading}
                    hasError={status.hasError}
                  />
                )}
              </div>
              {(hasActions || yamlViewButton) && (
                <div className={styles.actions}>
                  {yamlViewButton && (
                    // The Card has onClick={onNavigateToComponentSection} when interactive; without
                    // this boundary, clicking the YAML button would also navigate away.
                    <ClickBoundary data-cy="yaml-view-button">{yamlViewButton}</ClickBoundary>
                  )}
                  {hasActions && (
                    <>
                      <Button
                        accessibleName={t('ComponentCard.actionsMenu')}
                        data-cy="actions-menu-button"
                        design="Transparent"
                        icon="overflow"
                        onClick={handleMenuOpenerClick}
                      />
                      <Menu
                        ref={menuRef}
                        open={menuOpen}
                        onClose={() => setMenuOpen(false)}
                        onItemClick={(event) => {
                          event.stopImmediatePropagation();
                          const action = (event.detail.item as HTMLElement).dataset.action;
                          if (action === 'edit') onEditButtonClick?.();
                          if (action === 'delete') onDeleteButtonClick?.();
                          setMenuOpen(false);
                        }}
                      >
                        {onEditButtonClick && (
                          <MenuItem
                            data-action="edit"
                            data-cy="edit-menu-item"
                            icon="edit"
                            text={t('ComponentCard.editButton')}
                          />
                        )}
                        {onDeleteButtonClick && (
                          <MenuItem
                            data-action="delete"
                            data-cy="delete-menu-item"
                            icon="delete"
                            text={t('ComponentCard.deleteButton')}
                          />
                        )}
                      </Menu>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div data-cy="uninstalled-container" className={styles.uninstalledContainer}>
              {onInstallButtonClick && (
                <Button data-cy="install-button" icon="sap-icon://add-product" onClick={onInstallButtonClick}>
                  {t('ComponentCard.installButton', { component: name })}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
