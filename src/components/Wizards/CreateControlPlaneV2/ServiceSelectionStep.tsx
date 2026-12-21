import { CheckBox, Option, Select, SelectDomRef, Ui5CustomEvent } from '@ui5/webcomponents-react';
import { ReactNode, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CrossplaneProviderPicker,
  ProviderRowState,
} from '../../Shared/CrossplaneProviderPicker/CrossplaneProviderPicker.tsx';
import { ServiceSelection } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import { useManagedServicesQuery as _useManagedServicesQuery } from '../../../spaces/mcp/hooks/useManagedServicesQuery.ts';
import {
  CONTROL_PLANE_V2_SERVICES,
  getVisibleControlPlaneV2Services,
  ServiceKey,
} from '../../../spaces/controlPlaneV2/helpers/controlPlaneV2Services.ts';
import { getHighestVersion, getVersionDiff, latestAvailableVersion } from '../../../utils/componentsVersions.ts';
import styles from './ServiceSelectionStep.module.css';
import Loading from '../../Shared/Loading.tsx';
import { FlexBox } from '../../Ui/FlexBox';
import { Label } from '../../Ui/Label';

interface ServiceSelectionStepProps {
  services: ServiceSelection;
  onServicesChange: (services: ServiceSelection) => void;
  showLandscaper: boolean;
  /** Service whose card is highlighted and scrolled into view. */
  activeService: ServiceKey;
  onActiveServiceChange: (key: ServiceKey) => void;
  /** Called when an interaction should switch the YAML preview tab. */
  onActiveTabChange?: (tab: 'controlplane' | ServiceKey) => void;
  useManagedServicesQuery?: typeof _useManagedServicesQuery;
  /** Rendered as the last item of the service list (e.g. control-plane-level options). */
  footer?: ReactNode;
}

export function ServiceSelectionStep({
  services,
  onServicesChange,
  showLandscaper,
  activeService,
  onActiveServiceChange,
  onActiveTabChange,
  useManagedServicesQuery = _useManagedServicesQuery,
  footer,
}: ServiceSelectionStepProps) {
  const { t } = useTranslation();
  const { services: managedServices, crossplaneProviders, isLoading } = useManagedServicesQuery();
  const providerVersionMemory = useRef(new Map<string, string>());
  const cardRefs = useRef(new Map<ServiceKey, HTMLDivElement | null>());
  const isInitialScroll = useRef(true);
  const visibleServices = useMemo(() => getVisibleControlPlaneV2Services(showLandscaper), [showLandscaper]);

  // When the active service changes (e.g. the user clicks a tab above the editor), bring the matching
  // card on the left into view. `block: 'nearest'` is a no-op when the card is already visible.
  // Also fires when `isLoading` flips to false: on initial open the cards don't exist yet while the
  // catalog is loading, so we must re-attempt the scroll once the cards are mounted.
  // On first scroll the UI5 Dialog may still be animating; defer by 200 ms so the scroll container
  // has its final layout before scrollIntoView runs.
  useEffect(() => {
    if (isLoading) return;
    const scroll = () => {
      cardRefs.current.get(activeService)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    if (isInitialScroll.current) {
      isInitialScroll.current = false;
      const id = setTimeout(scroll, 200);
      return () => clearTimeout(id);
    }
    scroll();
  }, [activeService, isLoading]);

  const toggle = (key: ServiceKey, checked: boolean) => {
    const entry = services[key];
    let version = entry?.version ?? '';
    if (checked && !version) {
      const serviceName = CONTROL_PLANE_V2_SERVICES.find((s) => s.key === key)?.serviceName;
      const versions = managedServices.find((s) => s.name === serviceName)?.versions ?? [];
      version = getHighestVersion(versions.map((v) => v.version)) ?? '';
    }
    onActiveServiceChange(key);
    onActiveTabChange?.(checked ? key : 'controlplane');
    onServicesChange({
      ...services,
      [key]: { ...entry, selected: checked, version },
    });
  };

  const setVersion = (key: ServiceKey, version: string) => {
    onActiveServiceChange(key);
    onActiveTabChange?.(key);
    onServicesChange({
      ...services,
      [key]: { ...services[key], selected: services[key]?.selected ?? false, version },
    });
  };

  const crossplaneProviderStates: ProviderRowState[] = useMemo(
    () =>
      crossplaneProviders.map((provider) => {
        const selectedProvider = services.crossplane?.providers?.find((p) => p.name === provider.name);
        return {
          name: provider.name,
          isSelected: !!selectedProvider,
          selectedVersion: selectedProvider?.version ?? '',
        };
      }),
    [crossplaneProviders, services.crossplane?.providers],
  );

  const toggleCrossplaneProvider = (name: string) => {
    const currentProviders = services.crossplane?.providers ?? [];
    const nextProviders = currentProviders.some((p) => p.name === name)
      ? currentProviders.filter((p) => p.name !== name)
      : [...currentProviders, { name, version: providerVersionMemory.current.get(name) ?? '' }];
    onActiveServiceChange('crossplane');
    onActiveTabChange?.('crossplane');
    onServicesChange({
      ...services,
      crossplane: {
        ...services.crossplane,
        selected: services.crossplane?.selected ?? false,
        providers: nextProviders,
      },
    });
  };

  const setCrossplaneProviderVersion = (name: string, version: string) => {
    providerVersionMemory.current.set(name, version);
    const nextProviders = (services.crossplane?.providers ?? []).map((p) => (p.name === name ? { ...p, version } : p));
    onActiveServiceChange('crossplane');
    onActiveTabChange?.('crossplane');
    onServicesChange({
      ...services,
      crossplane: {
        ...services.crossplane,
        selected: services.crossplane?.selected ?? false,
        providers: nextProviders,
      },
    });
  };

  // Self-heals providers that are selected but versionless — either just toggled on with no
  // remembered version, or prefilled from edit mode where the backend reported no version.
  useEffect(() => {
    const providers = services.crossplane?.providers;
    if (!providers?.length) return;

    let changed = false;
    const nextProviders = providers.map((p) => {
      if (p.version) return p;
      const providerVersions = crossplaneProviders.find((cp) => cp.name === p.name)?.versions ?? [];
      const highest = getHighestVersion(providerVersions.map((v) => v.version));
      if (!highest) return p;
      changed = true;
      providerVersionMemory.current.set(p.name, highest);
      return { ...p, version: highest };
    });

    if (changed) {
      onServicesChange({
        ...services,
        crossplane: {
          ...services.crossplane,
          selected: services.crossplane?.selected ?? false,
          providers: nextProviders,
        },
      });
    }
  }, [services, crossplaneProviders, onServicesChange]);
  if (isLoading)
    return (
      <div className={styles.container}>
        <Loading />
      </div>
    );
  return (
    <div className={styles.container}>
      <p className={styles.intro}>{t('ServiceSelectionStep.intro')}</p>
      <div className={styles.grid}>
        {visibleServices.map(({ key, labelKey, logo, serviceName }) => {
          const entry = services[key];
          const selected = entry?.selected ?? false;
          const versions = managedServices.find((s) => s.name === serviceName)?.versions ?? [];
          const currentVersion = entry?.version ?? '';
          const versionOptions =
            currentVersion && !versions.some((v) => v.version === currentVersion)
              ? [{ version: currentVersion }, ...versions]
              : versions;
          const newerVersion = latestAvailableVersion(
            currentVersion,
            versions.map((v) => v.version),
            { sameMajorOnly: key === 'crossplane' },
          );
          return (
            <div
              key={key}
              ref={(el) => {
                cardRefs.current.set(key, el);
              }}
              className={`${styles.row} ${key === activeService ? styles.rowActive : ''}`.trim()}
              data-testid={`service-${key}-card`}
            >
              <FlexBox alignItems="Center" gap={12}>
                <img src={logo} alt={t(labelKey)} className={styles.logo} />
                <CheckBox
                  checked={selected}
                  text={t(labelKey)}
                  data-testid={`service-${key}-checkbox`}
                  onChange={(e) => toggle(key, e.target.checked)}
                />
              </FlexBox>
              {selected && (
                <FlexBox alignItems="Center" gap={8} className={styles.versionRow}>
                  <Label for={`service-${key}-version`}>{t('ServiceSelectionStep.versionLabel')}</Label>
                  <Select
                    id={`service-${key}-version`}
                    data-testid={`service-${key}-version`}
                    accessibleName={t('ServiceSelectionStep.versionLabel')}
                    value={entry?.version ?? ''}
                    className={styles.versionSelect}
                    onChange={(e: Ui5CustomEvent<SelectDomRef, { selectedOption: HTMLElement }>) =>
                      setVersion(key, e.detail.selectedOption.getAttribute('value') ?? '')
                    }
                  >
                    {versionOptions.map(({ version: v }) => (
                      <Option key={v} value={v}>
                        {v}
                      </Option>
                    ))}
                  </Select>
                  {newerVersion && (
                    <span
                      className={
                        getVersionDiff(currentVersion, newerVersion) === 'major'
                          ? styles.updateHintMajor
                          : getVersionDiff(currentVersion, newerVersion) === 'minor'
                            ? styles.updateHintMinor
                            : styles.updateHintPatch
                      }
                      title={t('ServiceSelectionStep.updateAvailableTooltip', { version: newerVersion })}
                    >
                      ↑ {newerVersion}
                    </span>
                  )}
                </FlexBox>
              )}
              {key === 'crossplane' && selected && (
                <div className={styles.providersSection}>
                  <Label>{t('ComponentInstallDialog.providers')}</Label>
                  <CrossplaneProviderPicker
                    providers={crossplaneProviderStates}
                    catalog={crossplaneProviders}
                    disabled={!entry?.version}
                    onToggle={toggleCrossplaneProvider}
                    onVersionChange={setCrossplaneProviderVersion}
                  />
                </div>
              )}
            </div>
          );
        })}
        {footer && <div className={styles.row}>{footer}</div>}
      </div>
    </div>
  );
}
