import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import IllustrationMessageType from '@ui5/webcomponents-fiori/dist/types/IllustrationMessageType.js';

import '@ui5/webcomponents-icons/dist/accept';
import '@ui5/webcomponents-icons/dist/activities';
import '@ui5/webcomponents-icons/dist/add';
import '@ui5/webcomponents-icons/dist/add-product';
import '@ui5/webcomponents-icons/dist/create-form';
import '@ui5/webcomponents-icons/dist/decline';
import '@ui5/webcomponents-icons/dist/message-success';
import '@ui5/webcomponents-icons/dist/navigation-left-arrow';
import '@ui5/webcomponents-icons/dist/navigation-right-arrow';
import '@ui5/webcomponents-icons/dist/save';
import '@ui5/webcomponents-icons/dist/user-edit';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { SplitterElement, SplitterLayout } from '@ui5/webcomponents-react';
import { Bar } from '../../Ui/Bar';
import { Button } from '../../Ui/Button';

import { Trans, useTranslation } from 'react-i18next';
import { stringify } from 'yaml';
import { useFeatureToggle } from '../../../context/FeatureToggleContext.tsx';
import { APIError } from '../../../lib/api/error.ts';
import {
  CHARGING_TARGET_LABEL,
  CHARGING_TARGET_TYPE_LABEL,
  DISPLAY_NAME_ANNOTATION,
} from '../../../lib/api/types/shared/keyNames.ts';
import { mapMemberRoleToClusterRole } from '../../../lib/api/types/shared/clusterRoles.ts';
import { MCP_V2_DEFAULT_ROLE, Member } from '../../../lib/api/types/shared/members.ts';
import { createManagedControlPlaneSchema } from '../../../lib/api/validations/schemas.ts';
import { useAuthOnboarding as _useAuthOnboarding } from '../../../spaces/onboarding/auth/AuthContextOnboarding.tsx';
import { idpPrefix } from '../../../utils/idpPrefix.ts';
import { CreateDialogProps } from '../../Dialogs/CreateWorkspaceDialogContainer.tsx';
import { MetadataForm } from '../../Dialogs/MetadataForm.tsx';
import { SupportInfoForm } from '../../Dialogs/SupportInfoForm.tsx';
import { extractSupportInfo } from '../../../lib/supportInfo.ts';
import { isEgressIpEnabled } from '../../../lib/egressIp.ts';
import { ErrorDialog, ErrorDialogHandle } from '../../Shared/ErrorMessageBox.tsx';

import { ManagedControlPlaneTemplate, noTemplateValue } from '../../../lib/api/types/templates/mcpTemplate.ts';
import { ManagedControlPlaneV2 } from '../../../spaces/onboarding/types/ControlPlane.ts';
import { buildNameWithPrefixesAndSuffixes } from '../../../utils/buildNameWithPrefixesAndSuffixes.ts';
import { parseResourceApiInfo } from '../../../utils/parseResourceApiInfo.ts';
import { Resource } from '../../../utils/removeManagedFieldsAndFilterData.ts';
import { stripIdpPrefix } from '../../../utils/stripIdpPrefix.ts';
import { IllustratedBanner } from '../../Ui/IllustratedBanner/IllustratedBanner.tsx';

import { useTelemetry } from '../../../lib/telemetry/telemetry.ts';
import { useCrossplaneQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useCrossplaneQuery.ts';
import { useEsoQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useEsoQuery.ts';
import { useFluxQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useFluxQuery.ts';
import { useKroQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useKroQuery.ts';
import { useLandscaperQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useLandscaperQuery.ts';
import { useMetricsOperatorQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useMetricsOperatorQuery.ts';
import { useOcmQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useOcmQuery.ts';
import { buildRoleBindingsForProviderMembers } from '../../../spaces/controlPlaneV2/helpers/buildRoleBindingsForProviderMembers.ts';
import {
  buildMcpV2GraphQLInput,
  stripEmptyAnnotations,
} from '../../../spaces/controlPlaneV2/helpers/controlPlaneV2GraphQLInput.ts';
import { extractMcpV2FormState } from '../../../spaces/controlPlaneV2/helpers/extractMcpV2FormState.ts';
import { hasAssignedIamMember } from '../../../spaces/controlPlaneV2/helpers/hasAssignedIamMember.ts';
import { useCreateControlPlaneV2GraphQL as _useCreateManagedControlPlaneV2GraphQL } from '../../../spaces/controlPlaneV2/hooks/useCreateControlPlaneV2GraphQL.ts';
import { useRefreshMcpV2ComponentsList as _useRefreshMcpV2ComponentsList } from '../../../spaces/controlPlaneV2/hooks/useRefreshMcpV2ComponentsList.ts';
import { useUpdateControlPlaneV2GraphQL as _useUpdateManagedControlPlaneV2GraphQL } from '../../../spaces/controlPlaneV2/hooks/useUpdateControlPlaneV2GraphQL.ts';
import { useCreateCrossplane as _useCreateCrossplane } from '../../../spaces/mcp/hooks/useCreateCrossplane.ts';
import { useCreateEso as _useCreateEso } from '../../../spaces/mcp/hooks/useCreateEso.ts';
import { useCreateFlux as _useCreateFlux } from '../../../spaces/mcp/hooks/useCreateFlux.ts';
import { useCreateKro as _useCreateKro } from '../../../spaces/mcp/hooks/useCreateKro.ts';
import { useCreateLandscaper as _useCreateLandscaper } from '../../../spaces/mcp/hooks/useCreateLandscaper.ts';
import { useCreateMetricsOperator as _useCreateMetricsOperator } from '../../../spaces/mcp/hooks/useCreateMetricsOperator.ts';
import { useCreateOcm as _useCreateOcm } from '../../../spaces/mcp/hooks/useCreateOcm.ts';
import { useDeleteCrossplane as _useDeleteCrossplane } from '../../../spaces/mcp/hooks/useDeleteCrossplane.ts';
import { useDeleteEso as _useDeleteEso } from '../../../spaces/mcp/hooks/useDeleteEso.ts';
import { useDeleteFlux as _useDeleteFlux } from '../../../spaces/mcp/hooks/useDeleteFlux.ts';
import { useDeleteKro as _useDeleteKro } from '../../../spaces/mcp/hooks/useDeleteKro.ts';
import { useDeleteLandscaper as _useDeleteLandscaper } from '../../../spaces/mcp/hooks/useDeleteLandscaper.ts';
import { useDeleteMetricsOperator as _useDeleteMetricsOperator } from '../../../spaces/mcp/hooks/useDeleteMetricsOperator.ts';
import { useDeleteOcm as _useDeleteOcm } from '../../../spaces/mcp/hooks/useDeleteOcm.ts';
import { useUpdateCrossplane as _useUpdateCrossplane } from '../../../spaces/mcp/hooks/useUpdateCrossplane.ts';
import { useUpdateEso as _useUpdateEso } from '../../../spaces/mcp/hooks/useUpdateEso.ts';
import { useUpdateFlux as _useUpdateFlux } from '../../../spaces/mcp/hooks/useUpdateFlux.ts';
import { useUpdateKro as _useUpdateKro } from '../../../spaces/mcp/hooks/useUpdateKro.ts';
import { useUpdateLandscaper as _useUpdateLandscaper } from '../../../spaces/mcp/hooks/useUpdateLandscaper.ts';
import { useUpdateMetricsOperator as _useUpdateMetricsOperator } from '../../../spaces/mcp/hooks/useUpdateMetricsOperator.ts';
import { useUpdateOcm as _useUpdateOcm } from '../../../spaces/mcp/hooks/useUpdateOcm.ts';
import { useManagedServicesQuery as _useManagedServicesQuery } from '../../../spaces/mcp/hooks/useManagedServicesQuery.ts';
import { ExtraProviderMetadata, McpV2Input, ServiceSelection } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import { resolveServiceMutationAction } from '../../../spaces/mcp/utils/resolveServiceMutationAction.ts';
import {
  buildServiceResource,
  getVisibleControlPlaneV2Services,
  ServiceKey,
} from '../../../spaces/controlPlaneV2/helpers/controlPlaneV2Services.ts';
import { Infobox } from '../../Ui/Infobox/Infobox.tsx';
import styles from '../CreateManagedControlPlane/CreateManagedControlPlaneWizardContainer.module.css';
import { SummarizeYamlPreview } from './SummarizeYamlPreview.tsx';
import { type ServicesActiveTab } from './ServicesYamlPreview.tsx';
import { DiscardChangesConfirmationDialog } from '../DiscardChangesConfirmationDialog.tsx';
import { CustomWizard } from '../../Ui/CustomWizard/CustomWizard.tsx';
import { CustomWizardStep } from '../../Ui/CustomWizard/CustomWizardStep.tsx';
import { IdentityProvidersStep } from './IdentityProviders/IdentityProvidersStep.tsx';
import { ServiceSelectionStep } from './ServiceSelectionStep.tsx';
import { StaticEgressIpCheckBox } from './StaticEgressIpCheckBox.tsx';
import { SummarizeStepV2 } from './SummarizeStepV2.tsx';
import { BusyIndicator } from '../../Ui/BusyIndicator';
import { Icon } from '../../Ui/Icon';
import { Text } from '../../Ui/Text';
import { Title } from '../../Ui/Title';
import { Dialog } from '../../Ui/Dialog';

type CreateManagedControlPlaneV2WizardContainerProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  projectName?: string;
  workspaceName?: string;
  isEditMode?: boolean;
  isDuplicateMode?: boolean;
  initialTemplateName?: string;
  initialData?: ManagedControlPlaneV2;
  initialSection?: WizardStepType;
  /** Service to focus in the Services step (card highlight + YAML tab). Defaults to the first one. */
  initialService?: ServiceKey;
  useCreateManagedControlPlaneV2GraphQL?: typeof _useCreateManagedControlPlaneV2GraphQL;
  useUpdateManagedControlPlaneV2GraphQL?: typeof _useUpdateManagedControlPlaneV2GraphQL;
  useRefreshMcpV2ComponentsList?: typeof _useRefreshMcpV2ComponentsList;
  useAuthOnboarding?: typeof _useAuthOnboarding;
  useCreateCrossplane?: typeof _useCreateCrossplane;
  useUpdateCrossplane?: typeof _useUpdateCrossplane;
  useDeleteCrossplane?: typeof _useDeleteCrossplane;
  useCreateFlux?: typeof _useCreateFlux;
  useUpdateFlux?: typeof _useUpdateFlux;
  useDeleteFlux?: typeof _useDeleteFlux;
  useCreateLandscaper?: typeof _useCreateLandscaper;
  useUpdateLandscaper?: typeof _useUpdateLandscaper;
  useDeleteLandscaper?: typeof _useDeleteLandscaper;
  useCreateEso?: typeof _useCreateEso;
  useUpdateEso?: typeof _useUpdateEso;
  useDeleteEso?: typeof _useDeleteEso;
  useCreateOcm?: typeof _useCreateOcm;
  useUpdateOcm?: typeof _useUpdateOcm;
  useDeleteOcm?: typeof _useDeleteOcm;
  useCreateKro?: typeof _useCreateKro;
  useUpdateKro?: typeof _useUpdateKro;
  useDeleteKro?: typeof _useDeleteKro;
  useCreateMetricsOperator?: typeof _useCreateMetricsOperator;
  useUpdateMetricsOperator?: typeof _useUpdateMetricsOperator;
  useDeleteMetricsOperator?: typeof _useDeleteMetricsOperator;
  useManagedServicesQuery?: typeof _useManagedServicesQuery;
};

export type WizardStepType = 'metadata' | 'members' | 'componentSelection' | 'supportInfo' | 'summarize' | 'success';

const wizardStepOrder: WizardStepType[] = [
  'metadata',
  'members',
  'componentSelection',
  'supportInfo',
  'summarize',
  'success',
];

const stepFields: Record<WizardStepType, (keyof CreateDialogProps)[]> = {
  metadata: ['name', 'displayName', 'chargingTarget', 'chargingTargetType'],
  members: ['members'],
  componentSelection: [],
  supportInfo: ['supportLandscape', 'supportServiceIds', 'supportSecurityContacts', 'supportOpsContacts'],
  summarize: [],
  success: [],
};

export const CreateControlPlaneV2WizardContainer: FC<CreateManagedControlPlaneV2WizardContainerProps> = ({
  isOpen,
  setIsOpen,
  projectName = '',
  workspaceName = '',
  isEditMode = false,
  isDuplicateMode = false,
  initialTemplateName,
  initialData,
  initialSection,
  initialService,
  useCreateManagedControlPlaneV2GraphQL = _useCreateManagedControlPlaneV2GraphQL,
  useUpdateManagedControlPlaneV2GraphQL = _useUpdateManagedControlPlaneV2GraphQL,
  useRefreshMcpV2ComponentsList = _useRefreshMcpV2ComponentsList,
  useAuthOnboarding = _useAuthOnboarding,
  useCreateCrossplane = _useCreateCrossplane,
  useUpdateCrossplane = _useUpdateCrossplane,
  useDeleteCrossplane = _useDeleteCrossplane,
  useCreateFlux = _useCreateFlux,
  useUpdateFlux = _useUpdateFlux,
  useDeleteFlux = _useDeleteFlux,
  useCreateLandscaper = _useCreateLandscaper,
  useUpdateLandscaper = _useUpdateLandscaper,
  useDeleteLandscaper = _useDeleteLandscaper,
  useCreateEso = _useCreateEso,
  useUpdateEso = _useUpdateEso,
  useDeleteEso = _useDeleteEso,
  useCreateOcm = _useCreateOcm,
  useUpdateOcm = _useUpdateOcm,
  useDeleteOcm = _useDeleteOcm,
  useCreateKro = _useCreateKro,
  useUpdateKro = _useUpdateKro,
  useDeleteKro = _useDeleteKro,
  useCreateMetricsOperator = _useCreateMetricsOperator,
  useUpdateMetricsOperator = _useUpdateMetricsOperator,
  useDeleteMetricsOperator = _useDeleteMetricsOperator,
  useManagedServicesQuery = _useManagedServicesQuery,
}) => {
  const { t } = useTranslation();
  const telemetry = useTelemetry();
  const refreshMcpV2ComponentsList = useRefreshMcpV2ComponentsList();
  const { user } = useAuthOnboarding();
  const { showLandscaperCard } = useFeatureToggle();
  const errorDialogRef = useRef<ErrorDialogHandle>(null);
  // projectName uses the "project-<name>" namespace prefix convention; strip it for GraphQL queries
  const bareProjectName = projectName.startsWith('project-') ? projectName.slice('project-'.length) : projectName;
  const [selectedStep, setSelectedStep] = useState<WizardStepType>(initialSection ?? 'metadata');
  const [visitedSteps, setVisitedSteps] = useState<Set<WizardStepType>>(
    () => new Set(isEditMode ? (wizardStepOrder.filter((s) => s !== 'success') as WizardStepType[]) : ['metadata']),
  );
  const [metadataFormKey, setMetadataFormKey] = useState(0);
  const [extraProviders, setExtraProviders] = useState<ExtraProviderMetadata[]>([]);

  const normalizeChargingTargetType = useCallback((val?: string | null) => (val ?? '').trim().toLowerCase(), []);
  // Here we will use OnboardingAPI to get all available templates
  const templates = useMemo<ManagedControlPlaneTemplate[]>(() => [], []);

  const [selectedTemplateValue, setSelectedTemplateValue] = useState<string>(noTemplateValue);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.metadata.name === selectedTemplateValue),
    [templates, selectedTemplateValue],
  );

  const templateAffixes = useMemo(
    () => ({
      namePrefix: selectedTemplate?.spec.meta.name?.prefix ?? '',
      nameSuffix: selectedTemplate?.spec.meta.name?.suffix ?? '',
      displayNamePrefix: selectedTemplate?.spec.meta.displayName?.prefix ?? '',
      displayNameSuffix: selectedTemplate?.spec.meta.displayName?.suffix ?? '',
    }),
    [selectedTemplate],
  );

  useEffect(() => {
    const exists = templates.some((t) => t.metadata.name === selectedTemplateValue);
    if (!exists && selectedTemplateValue !== noTemplateValue) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedTemplateValue(noTemplateValue);
    }
  }, [templates, selectedTemplateValue]);

  useEffect(() => {
    if (!isOpen) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedTemplateValue(initialTemplateName ?? noTemplateValue);
  }, [isOpen, initialTemplateName]);

  const validationSchemaCreateManagedControlPlane = useMemo(() => createManagedControlPlaneSchema(t), [t]);
  const {
    register,
    handleSubmit,
    resetField,
    setValue,
    reset,
    watch,
    getValues,
    control,
    trigger,

    formState: { errors, isDirty },
  } = useForm<CreateDialogProps>({
    resolver: zodResolver(validationSchemaCreateManagedControlPlane),
    defaultValues: {
      name: '',
      displayName: '',
      chargingTarget: '',
      chargingTargetType: '',
      members: [],
      componentsList: [],
      supportLandscape: '',
      supportServiceIds: '',
      supportSecurityContacts: '',
      supportOpsContacts: '',
      staticEgressIp: false,
    },
    mode: 'onChange',
  });

  // Only reacts to the template *selection actually changing* (tracked via a ref, since re-entering
  // the metadata step via Back/Next must not remount the form or touch the charging-target fields).
  const appliedTemplateRef = useRef<ManagedControlPlaneTemplate | undefined>(undefined);
  useEffect(() => {
    if (selectedStep !== 'metadata') return;
    if (appliedTemplateRef.current === selectedTemplate) return;
    appliedTemplateRef.current = selectedTemplate;

    if (selectedTemplate) {
      // `shouldValidate` only on the second call: setValue always writes the field immediately,
      // so by the time validation runs both fields are already set — no transient invalid window
      // where `chargingTargetType` is set but `chargingTarget` is still empty.
      setValue('chargingTarget', selectedTemplate.spec.meta.chargingTarget.value, { shouldDirty: true });
      setValue('chargingTargetType', normalizeChargingTargetType(selectedTemplate.spec.meta.chargingTarget.type), {
        shouldValidate: true,
        shouldDirty: true,
      });
    }

    setMetadataFormKey((k) => k + 1);
  }, [selectedTemplate, selectedStep, setValue, normalizeChargingTargetType]);

  const nextButtonText = useMemo(
    () => ({
      metadata: t('buttons.next'),
      members: t('buttons.next'),
      componentSelection: t('buttons.next'),
      supportInfo: t('buttons.next'),
      summarize: isEditMode ? t('buttons.update') : t('buttons.create'),
      success: t('buttons.close'),
    }),
    [t, isEditMode],
  );

  const resetFormAndClose = useCallback(() => {
    reset();
    setSelectedStep('metadata');
    setIsOpen(false);
  }, [reset, setIsOpen]);

  // Escape/backdrop and the footer Close buttons all route through here so an accidental close
  // can't silently discard an in-progress edit — only resetFormAndClose() actually tears down state.
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);
  const requestClose = useCallback(() => {
    if (isDirty) {
      setIsDiscardConfirmOpen(true);
      return;
    }
    resetFormAndClose();
  }, [isDirty, resetFormAndClose]);
  const confirmDiscardAndClose = useCallback(() => {
    setIsDiscardConfirmOpen(false);
    resetFormAndClose();
  }, [resetFormAndClose]);

  const clearFormFields = useCallback(() => {
    resetField('name');
    resetField('chargingTarget');
    resetField('chargingTargetType');
    resetField('displayName');
  }, [resetField]);

  // Seed a fresh create-mode form with the current user as the sole member.
  useEffect(() => {
    if (isEditMode || !user?.email || !isOpen) return;
    setValue('members', [{ name: user.email, roles: [MCP_V2_DEFAULT_ROLE], kind: 'User' }]);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExtraProviders([]);
  }, [isEditMode, user?.email, isOpen, setValue]);

  // Clear transient metadata fields on close so a reopen starts blank.
  useEffect(() => {
    if (isOpen) return;
    clearFormFields();
  }, [isOpen, clearFormFields]);

  const { createMcp, loading: isCreatingMcp } = useCreateManagedControlPlaneV2GraphQL();
  const { updateMcp, loading: isUpdatingMcp } = useUpdateManagedControlPlaneV2GraphQL();
  const isSubmitting = isEditMode ? isUpdatingMcp : isCreatingMcp;

  // Services state — selected + optional version per service
  const [services, setServices] = useState<ServiceSelection>({});
  const [activeService, setActiveService] = useState<ServiceKey | undefined>(initialService);
  const [activeYamlTab, setActiveYamlTab] = useState<ServicesActiveTab>(
    (initialService as ServicesActiveTab | undefined) ?? 'controlplane',
  );

  // Edit-mode: query existing service state to pre-populate the step.
  // Hooks are always called (rules of hooks) but skipped when not relevant.
  const editNs = initialData?.metadata?.namespace ?? '';
  const editName = initialData?.metadata?.name ?? '';
  const skipKpi = !isEditMode || !editName || !editNs;
  const { crossplaneData, isLoading: isCrossplaneKpiLoading } = useCrossplaneQuery(
    skipKpi ? '' : editName,
    skipKpi ? '' : editNs,
  );
  const { fluxData, isLoading: isFluxKpiLoading } = useFluxQuery(skipKpi ? '' : editName, skipKpi ? '' : editNs);
  const { landscaperData, isLoading: isLandscaperKpiLoading } = useLandscaperQuery(
    skipKpi ? '' : editName,
    skipKpi ? '' : editNs,
  );
  const { esoData, isLoading: isEsoKpiLoading } = useEsoQuery(skipKpi ? '' : editName, skipKpi ? '' : editNs);
  const { ocmData, isLoading: isOcmKpiLoading } = useOcmQuery(skipKpi ? '' : editName, skipKpi ? '' : editNs);
  const { kroData, isLoading: isKroKpiLoading } = useKroQuery(skipKpi ? '' : editName, skipKpi ? '' : editNs);
  const { metricsOperatorData, isLoading: isMetricsOperatorKpiLoading } = useMetricsOperatorQuery(
    skipKpi ? '' : editName,
    skipKpi ? '' : editNs,
  );

  // Landscaper is toggle-gated for new installs, but an already-installed Landscaper must stay
  // visible in edit mode so it can still be managed/removed even after the toggle is off.
  const showLandscaper = showLandscaperCard || (isEditMode && !!landscaperData?.isInstalled);
  const visibleServices = useMemo(() => getVisibleControlPlaneV2Services(showLandscaper), [showLandscaper]);
  // Falls back to the first visible service (Crossplane) until the user focuses another one.
  const resolvedActiveService =
    activeService && visibleServices.some((s) => s.key === activeService) ? activeService : visibleServices[0].key;

  // Gates the Members → Components transition so it never reads stale "was this installed" data.
  const isKpiLoading =
    !skipKpi &&
    (isCrossplaneKpiLoading ||
      isFluxKpiLoading ||
      isLandscaperKpiLoading ||
      isEsoKpiLoading ||
      isOcmKpiLoading ||
      isKroKpiLoading ||
      isMetricsOperatorKpiLoading);

  // Prefill once per edit session, not per visit to the step, so it can't wipe user edits on back/forward
  // nav — and, being real state rather than a ref, a later background KPI refetch (e.g. triggered by an
  // unrelated mutation elsewhere) can't re-block navigation once Components has already been seeded once.
  const [hasPrefilledServices, setHasPrefilledServices] = useState(false);
  // Reset when the wizard closes (or is reused for a different resource) so a fresh edit session
  // re-seeds from live data instead of silently reusing the previous session's snapshot.
  useEffect(() => {
    if (!isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasPrefilledServices(false);
      setServices({});

      setVisitedSteps(
        new Set(isEditMode ? (wizardStepOrder.filter((s) => s !== 'success') as WizardStepType[]) : ['metadata']),
      );
    }
  }, [isOpen, isEditMode]);
  useEffect(() => {
    if (!isEditMode || skipKpi || isKpiLoading || hasPrefilledServices) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasPrefilledServices(true);

    setServices({
      crossplane: crossplaneData
        ? {
            selected: crossplaneData.isInstalled,
            version: crossplaneData.version ?? '',
            providers: crossplaneData.providers
              .filter((p): p is { name: string; version: string | null } => !!p.name)
              .map((p) => ({ name: p.name, version: p.version ?? '' })),
          }
        : undefined,
      flux: fluxData ? { selected: fluxData.isInstalled, version: fluxData.version ?? '' } : undefined,
      landscaper: landscaperData
        ? { selected: landscaperData.isInstalled, version: landscaperData.version ?? '' }
        : undefined,
      externalSecretsOperator: esoData ? { selected: esoData.isInstalled, version: esoData.version ?? '' } : undefined,
      ocm: ocmData ? { selected: ocmData.isInstalled, version: ocmData.version ?? '' } : undefined,
      kro: kroData ? { selected: kroData.isInstalled, version: kroData.version ?? '' } : undefined,
      metricsOperator: metricsOperatorData
        ? { selected: metricsOperatorData.isInstalled, version: metricsOperatorData.version ?? '' }
        : undefined,
    });
  }, [
    isEditMode,
    skipKpi,
    isKpiLoading,
    hasPrefilledServices,
    crossplaneData,
    fluxData,
    landscaperData,
    esoData,
    ocmData,
    kroData,
    metricsOperatorData,
  ]);

  // Service create/update/delete hooks (always called per rules of hooks)
  const { create: createCrossplane } = useCreateCrossplane();
  const { create: createFlux } = useCreateFlux();
  const { create: createLandscaper } = useCreateLandscaper();
  const { create: createEso } = useCreateEso();
  const { create: createOcm } = useCreateOcm();
  const { create: createKro } = useCreateKro();
  const { update: updateCrossplane } = useUpdateCrossplane();
  const { update: updateFlux } = useUpdateFlux();
  const { update: updateLandscaper } = useUpdateLandscaper();
  const { update: updateEso } = useUpdateEso();
  const { update: updateOcm } = useUpdateOcm();
  const { update: updateKro } = useUpdateKro();
  const { deleteCrossplane } = useDeleteCrossplane();
  const { deleteFlux } = useDeleteFlux();
  const { deleteLandscaper } = useDeleteLandscaper();
  const { deleteEso } = useDeleteEso();
  const { deleteOcm } = useDeleteOcm();
  const { deleteKro } = useDeleteKro();
  const { create: createMetricsOperator } = useCreateMetricsOperator();
  const { update: updateMetricsOperator } = useUpdateMetricsOperator();
  const { deleteMetricsOperator } = useDeleteMetricsOperator();
  const name = useWatch({ control, name: 'name' });
  const displayName = useWatch({ control, name: 'displayName' });
  const chargingTarget = useWatch({ control, name: 'chargingTarget' });
  const chargingTargetType = useWatch({ control, name: 'chargingTargetType' });
  const members = useWatch({ control, name: 'members' });
  const supportLandscape = useWatch({ control, name: 'supportLandscape' });
  const supportServiceIds = useWatch({ control, name: 'supportServiceIds' });
  const supportSecurityContacts = useWatch({ control, name: 'supportSecurityContacts' });
  const supportOpsContacts = useWatch({ control, name: 'supportOpsContacts' });
  const staticEgressIp = useWatch({ control, name: 'staticEgressIp' });
  // The platform ignores removing the enable annotation from a running ControlPlane, so once it
  // is set the opt-in cannot be revoked from the wizard.
  const isStaticEgressIpLocked = isEditMode && isEgressIpEnabled(initialData?.metadata.annotations);

  const hasNoAssignedMembers = useMemo(
    () => !hasAssignedIamMember(members ?? [], extraProviders),
    [members, extraProviders],
  );

  const rawInput = useMemo<McpV2Input>(() => {
    const { finalName, finalDisplayName } = buildNameWithPrefixesAndSuffixes(name, displayName, templateAffixes);
    const defaultProviderMembers = (members ?? []).filter((m) => !m.provider);
    const roleBindings = buildRoleBindingsForProviderMembers(defaultProviderMembers);
    const extraProvidersInput = extraProviders.map((p) => ({
      ...p,
      roleBindings: buildRoleBindingsForProviderMembers((members ?? []).filter((m) => m.provider === p.name)),
    }));
    return {
      name: finalName,
      displayName: finalDisplayName,
      chargingTarget: chargingTarget ?? '',
      chargingTargetType: chargingTargetType ?? '',
      namespace: `${projectName}--ws-${workspaceName}`,
      roleBindings,
      extraProviders: extraProvidersInput,
      supportLandscape,
      supportServiceIds,
      supportSecurityContacts,
      supportOpsContacts,
      staticEgressIp,
    };
  }, [
    name,
    displayName,
    chargingTarget,
    chargingTargetType,
    templateAffixes,
    projectName,
    workspaceName,
    members,
    extraProviders,
    supportLandscape,
    supportServiceIds,
    supportSecurityContacts,
    supportOpsContacts,
    staticEgressIp,
  ]);

  const originalYamlString = useMemo(() => {
    if (!isEditMode || !initialData) return '';
    const { members: initMembers, extraProviders: initExtraProviders } = extractMcpV2FormState(initialData);
    const initDefaultMembers = initMembers.filter((m) => !m.provider);
    const initSupport = extractSupportInfo(initialData.metadata.annotations);
    const originalInput: McpV2Input = {
      name: initialData.metadata.name,
      namespace: initialData.metadata.namespace,
      displayName: initialData.metadata.annotations[DISPLAY_NAME_ANNOTATION] ?? '',
      chargingTarget: initialData.metadata.labels[CHARGING_TARGET_LABEL] ?? '',
      chargingTargetType: initialData.metadata.labels[CHARGING_TARGET_TYPE_LABEL] ?? '',
      roleBindings: buildRoleBindingsForProviderMembers(initDefaultMembers),
      extraProviders: initExtraProviders.map((p) => ({
        ...p,
        roleBindings: buildRoleBindingsForProviderMembers(initMembers.filter((m) => m.provider === p.name)),
      })),
      supportLandscape: initSupport.supportLandscape,
      supportServiceIds: initSupport.supportServiceIds,
      supportSecurityContacts: initSupport.supportSecurityContacts,
      supportOpsContacts: initSupport.supportOpsContacts,
      staticEgressIp: isEgressIpEnabled(initialData.metadata.annotations),
    };
    return stringify(stripEmptyAnnotations(buildMcpV2GraphQLInput(originalInput)));
  }, [isEditMode, initialData]);

  const { yamlString, apiGroupName, apiVersion } = useMemo(() => {
    const res = buildMcpV2GraphQLInput(rawInput);
    return {
      yamlString: stringify(stripEmptyAnnotations(res)),
      ...parseResourceApiInfo(res as unknown as Resource),
    };
  }, [rawInput]);

  const handleYamlTabChange = useCallback((tab: ServicesActiveTab) => {
    setActiveYamlTab(tab);
    if (tab !== 'controlplane') {
      setActiveService(tab);
    }
  }, []);

  const sharedYamlPreview = (
    <SummarizeYamlPreview
      cpYamlString={yamlString}
      cpOriginalYamlString={originalYamlString}
      cpApiVersion={apiVersion}
      cpApiGroupName={apiGroupName}
      cpFilename={`mcp_${rawInput.namespace}_${rawInput.name}`}
      isEditMode={isEditMode}
      services={services}
      visibleServices={visibleServices}
      resourceName={rawInput.name}
      resourceNamespace={rawInput.namespace}
      activeTab={activeYamlTab}
      onActiveTabChange={handleYamlTabChange}
    />
  );

  const initialServices = useMemo(
    () => ({
      crossplane: !!crossplaneData?.isInstalled,
      flux: !!fluxData?.isInstalled,
      landscaper: !!landscaperData?.isInstalled,
      externalSecretsOperator: !!esoData?.isInstalled,
      ocm: !!ocmData?.isInstalled,
      kro: !!kroData?.isInstalled,
      metricsOperator: !!metricsOperatorData?.isInstalled,
    }),
    [crossplaneData, fluxData, landscaperData, esoData, ocmData, kroData, metricsOperatorData],
  );

  const initialCrossplaneProviders = useMemo(
    () =>
      (crossplaneData?.providers ?? [])
        .filter((p): p is { name: string; version: string | null } => !!p.name)
        .map((p) => ({ name: p.name, version: p.version ?? null })),
    [crossplaneData],
  );

  const handleCreateManagedControlPlane = useCallback(async (): Promise<boolean> => {
    try {
      const cpName = isEditMode ? (initialData?.metadata?.name ?? '') : rawInput.name;
      const cpNamespace = isEditMode ? (initialData?.metadata?.namespace ?? '') : rawInput.namespace;

      if (isEditMode) {
        await updateMcp({
          name: cpName,
          namespace: cpNamespace,
          displayName: rawInput.displayName,
          chargingTarget: rawInput.chargingTarget,
          chargingTargetType: rawInput.chargingTargetType,
          roleBindings: rawInput.roleBindings,
          extraProviders: rawInput.extraProviders,
          supportLandscape: rawInput.supportLandscape,
          supportServiceIds: rawInput.supportServiceIds,
          supportSecurityContacts: rawInput.supportSecurityContacts,
          supportOpsContacts: rawInput.supportOpsContacts,
          staticEgressIp: rawInput.staticEgressIp,
        });
      } else {
        await createMcp(rawInput);
      }

      // Named so a partial failure below can report which service(s) failed.
      const servicePromises: { name: string; promise: Promise<unknown> }[] = [];

      const makeServiceObject = (key: ServiceKey) => ({
        namespace: cpNamespace,
        object: buildServiceResource(key, services[key], cpName, cpNamespace),
      });

      const crossplaneAction = resolveServiceMutationAction(
        isEditMode,
        !!crossplaneData?.isInstalled,
        !!services.crossplane?.selected,
      );
      if (crossplaneAction === 'create' || crossplaneAction === 'update') {
        const vars = makeServiceObject('crossplane');
        servicePromises.push({
          name: 'Crossplane',
          promise:
            crossplaneAction === 'update'
              ? updateCrossplane({ ...vars, name: cpName })
              : createCrossplane({ ...vars, name: cpName }),
        });
      } else if (crossplaneAction === 'delete') {
        servicePromises.push({
          name: 'Crossplane',
          promise: deleteCrossplane({ name: cpName, namespace: cpNamespace }),
        });
      }

      const fluxAction = resolveServiceMutationAction(isEditMode, !!fluxData?.isInstalled, !!services.flux?.selected);
      if (fluxAction === 'create' || fluxAction === 'update') {
        const vars = makeServiceObject('flux');
        servicePromises.push({
          name: 'Flux',
          promise:
            fluxAction === 'update' ? updateFlux({ ...vars, name: cpName }) : createFlux({ ...vars, name: cpName }),
        });
      } else if (fluxAction === 'delete') {
        servicePromises.push({ name: 'Flux', promise: deleteFlux({ name: cpName, namespace: cpNamespace }) });
      }

      const landscaperAction = resolveServiceMutationAction(
        isEditMode,
        !!landscaperData?.isInstalled,
        !!services.landscaper?.selected,
      );
      if (landscaperAction === 'create' || landscaperAction === 'update') {
        const vars = makeServiceObject('landscaper');
        servicePromises.push({
          name: 'Landscaper',
          promise:
            landscaperAction === 'update'
              ? updateLandscaper({ ...vars, name: cpName })
              : createLandscaper({ ...vars, name: cpName }),
        });
      } else if (landscaperAction === 'delete') {
        servicePromises.push({
          name: 'Landscaper',
          promise: deleteLandscaper({ name: cpName, namespace: cpNamespace }),
        });
      }

      const esoAction = resolveServiceMutationAction(
        isEditMode,
        !!esoData?.isInstalled,
        !!services.externalSecretsOperator?.selected,
      );
      if (esoAction === 'create' || esoAction === 'update') {
        const vars = makeServiceObject('externalSecretsOperator');
        servicePromises.push({
          name: 'ExternalSecretsOperator',
          promise: esoAction === 'update' ? updateEso({ ...vars, name: cpName }) : createEso({ ...vars, name: cpName }),
        });
      } else if (esoAction === 'delete') {
        servicePromises.push({
          name: 'ExternalSecretsOperator',
          promise: deleteEso({ name: cpName, namespace: cpNamespace }),
        });
      }

      const ocmAction = resolveServiceMutationAction(isEditMode, !!ocmData?.isInstalled, !!services.ocm?.selected);
      if (ocmAction === 'create' || ocmAction === 'update') {
        const vars = makeServiceObject('ocm');
        servicePromises.push({
          name: 'OCM',
          promise: ocmAction === 'update' ? updateOcm({ ...vars, name: cpName }) : createOcm({ ...vars, name: cpName }),
        });
      } else if (ocmAction === 'delete') {
        servicePromises.push({ name: 'OCM', promise: deleteOcm({ name: cpName, namespace: cpNamespace }) });
      }

      const kroAction = resolveServiceMutationAction(isEditMode, !!kroData?.isInstalled, !!services.kro?.selected);
      if (kroAction === 'create' || kroAction === 'update') {
        const vars = makeServiceObject('kro');
        servicePromises.push({
          name: 'KRO',
          promise: kroAction === 'update' ? updateKro({ ...vars, name: cpName }) : createKro({ ...vars, name: cpName }),
        });
      } else if (kroAction === 'delete') {
        servicePromises.push({ name: 'KRO', promise: deleteKro({ name: cpName, namespace: cpNamespace }) });
      }

      const metricsOperatorAction = resolveServiceMutationAction(
        isEditMode,
        !!metricsOperatorData?.isInstalled,
        !!services.metricsOperator?.selected,
      );
      if (metricsOperatorAction === 'create' || metricsOperatorAction === 'update') {
        const vars = makeServiceObject('metricsOperator');
        servicePromises.push({
          name: 'MetricsOperator',
          promise:
            metricsOperatorAction === 'update'
              ? updateMetricsOperator({ ...vars, name: cpName })
              : createMetricsOperator({ ...vars, name: cpName }),
        });
      } else if (metricsOperatorAction === 'delete') {
        servicePromises.push({
          name: 'MetricsOperator',
          promise: deleteMetricsOperator({ name: cpName, namespace: cpNamespace }),
        });
      }

      const settledServices = await Promise.allSettled(servicePromises.map((s) => s.promise));
      const failedServices = settledServices
        .map((result, index) =>
          result.status === 'rejected' ? { name: servicePromises[index].name, reason: result.reason } : null,
        )
        .filter((failure): failure is { name: string; reason: unknown } => failure !== null);
      if (failedServices.length > 0) {
        const details = failedServices
          .map(({ name, reason }) => `${name}: ${reason instanceof Error ? reason.message : String(reason)}`)
          .join('; ');
        throw new Error(`Failed to apply changes for service(s): ${details}`);
      }

      // Per-service mutations above each only refetch their own single-service KPI query (e.g.
      // GET_CROSSPLANE_QUERY) — not the grid's combined list, so the ControlPlaneCard lifecycle
      // badges would otherwise stay stale until an unrelated refetch happened to fire.
      refreshMcpV2ComponentsList();

      telemetry.track({ category: 'controlplane', action: isEditMode ? 'edited' : 'created', source: 'v2' });
      setSelectedStep('success');
      return true;
    } catch (e) {
      const message =
        e instanceof APIError ? `${e.message}: ${JSON.stringify(e.info)}` : e instanceof Error ? e.message : String(e);
      if (errorDialogRef.current) {
        errorDialogRef.current.showErrorDialog(message);
      }
      return false;
    }
  }, [
    isEditMode,
    updateMcp,
    initialData,
    createMcp,
    rawInput,
    telemetry,
    refreshMcpV2ComponentsList,
    services,
    crossplaneData,
    fluxData,
    landscaperData,
    esoData,
    ocmData,
    kroData,
    createCrossplane,
    createFlux,
    createLandscaper,
    createEso,
    createOcm,
    createKro,
    updateCrossplane,
    updateFlux,
    updateLandscaper,
    updateEso,
    updateOcm,
    updateKro,
    deleteCrossplane,
    deleteFlux,
    deleteLandscaper,
    deleteEso,
    deleteOcm,
    deleteKro,
    metricsOperatorData,
    createMetricsOperator,
    updateMetricsOperator,
    deleteMetricsOperator,
  ]);

  const handleBeforeStepChange = useCallback(
    async (fromStep: string, toStep: string): Promise<boolean> => {
      const fromIdx = wizardStepOrder.indexOf(fromStep as WizardStepType);
      const toIdx = wizardStepOrder.indexOf(toStep as WizardStepType);

      if (fromStep === 'members' && hasNoAssignedMembers) {
        await trigger(stepFields.members);
        return false;
      }

      if (toIdx <= fromIdx) {
        setVisitedSteps((prev) => new Set([...prev, fromStep as WizardStepType]));
        return true;
      }

      let valid: boolean;

      if (fromStep === 'metadata') {
        valid = await new Promise<boolean>((resolve) => {
          handleSubmit(
            () => resolve(true),
            () => resolve(false),
          )();
        });
      } else if (fromStep === 'members') {
        valid = (await trigger(stepFields.members)) && !hasNoAssignedMembers;
      } else {
        const fields = stepFields[fromStep as WizardStepType];
        valid = fields.length > 0 ? await trigger(fields) : true;
      }

      setVisitedSteps((prev) => new Set([...prev, fromStep as WizardStepType]));
      return valid;
    },
    [handleSubmit, trigger, hasNoAssignedMembers],
  );

  const onNextClick = useCallback(async () => {
    setVisitedSteps((prev) => new Set([...prev, selectedStep]));

    switch (selectedStep) {
      case 'metadata':
        handleSubmit(() => setSelectedStep('members'))();
        break;
      case 'members': {
        if (hasNoAssignedMembers) return;
        const membersValid = await trigger(stepFields.members);
        if (!membersValid) return;
        setSelectedStep('componentSelection');
        break;
      }
      case 'componentSelection':
        setSelectedStep('supportInfo');
        break;
      case 'supportInfo': {
        const fields = stepFields.supportInfo;
        if (fields.length > 0) {
          const isValid = await trigger(fields);
          if (!isValid) return;
        }
        setSelectedStep('summarize');
        break;
      }
      case 'summarize':
        if (isSubmitting) return;
        void handleCreateManagedControlPlane();
        break;
      case 'success':
        resetFormAndClose();
        break;
      default:
        break;
    }
  }, [
    selectedStep,
    hasNoAssignedMembers,
    handleSubmit,
    trigger,
    setSelectedStep,
    handleCreateManagedControlPlane,
    resetFormAndClose,
    isSubmitting,
  ]);

  const setMembers = useCallback(
    (members: Member[]) => {
      setValue('members', members, { shouldValidate: true });
    },
    [setValue],
  );

  const stepHasError = useCallback(
    (step: WizardStepType): boolean => {
      if (step === 'members') return !!errors.members || hasNoAssignedMembers;
      return stepFields[step].some((field) => !!errors[field as keyof typeof errors]);
    },
    [errors, hasNoAssignedMembers],
  );

  const getStepIcon = useCallback(
    (step: WizardStepType, defaultIcon: string): string => {
      if (step === selectedStep) return defaultIcon;
      if (!visitedSteps.has(step)) return defaultIcon;
      return stepHasError(step) ? 'error' : 'accept';
    },
    [selectedStep, visitedSteps, stepHasError],
  );

  const getStepSubtitle = useCallback(
    (step: WizardStepType): string | undefined => {
      if (!visitedSteps.has(step) || step === selectedStep) return undefined;
      if (step === 'members' && hasNoAssignedMembers) return t('wizard.stepError.noMember');
      if (stepFields[step].some((f) => !!errors[f as keyof typeof errors])) return t('wizard.stepError.requiredFields');
      return undefined;
    },
    [visitedSteps, selectedStep, errors, hasNoAssignedMembers, t],
  );

  const isStepDisabled = useCallback(
    (step: WizardStepType): boolean => step === 'success' && selectedStep !== 'success',
    [selectedStep],
  );

  const onBackClick = useCallback(() => {
    if (selectedStep === 'members' && hasNoAssignedMembers) return;
    const currentIndex = wizardStepOrder.indexOf(selectedStep);
    if (currentIndex > 0) {
      setSelectedStep(wizardStepOrder[currentIndex - 1]);
    }
  }, [selectedStep, hasNoAssignedMembers]);

  // Prefill form when editing. Keyed off the resource's identity rather than its object
  // reference, and reset when closed, so: (a) a background refetch of the *same* resource
  // (new `initialData` object, same name+namespace) can't clobber in-progress edits, but
  // (b) a genuine reopen — even for the same resource — always re-prefills from live data.
  const editResourceKey = initialData ? `${initialData.metadata.namespace}/${initialData.metadata.name}` : undefined;
  const prefilledResourceRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!isOpen || !initialData) {
      prefilledResourceRef.current = undefined;
      return;
    }
    if (prefilledResourceRef.current === editResourceKey) return;
    prefilledResourceRef.current = editResourceKey;

    const { members, extraProviders: prefilledProviders } = extractMcpV2FormState(initialData);
    const name = initialData.metadata.name;
    const annotations = initialData.metadata.annotations;
    const labels = initialData.metadata.labels;
    const support = extractSupportInfo(annotations);
    reset({
      name,
      displayName: annotations[DISPLAY_NAME_ANNOTATION] ?? '',
      chargingTarget: labels[CHARGING_TARGET_LABEL] ?? '',
      chargingTargetType: labels[CHARGING_TARGET_TYPE_LABEL] ?? '',
      members,
      componentsList: [],
      supportLandscape: support.supportLandscape ?? '',
      supportServiceIds: support.supportServiceIds ?? '',
      supportSecurityContacts: support.supportSecurityContacts ?? '',
      supportOpsContacts: support.supportOpsContacts ?? '',
      staticEgressIp: isEgressIpEnabled(annotations),
    });

    setExtraProviders(prefilledProviders);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editResourceKey]);
  const normalizeMemberKind = useCallback((kindInput?: string | null) => {
    const normalizedKind = (kindInput ?? '').toString().trim().toLowerCase();
    return normalizedKind === 'group' ? 'Group' : 'User';
  }, []);

  const appliedTemplateMembersRef = useRef(false);

  useEffect(() => {
    appliedTemplateMembersRef.current = false;
  }, [selectedTemplateValue, isOpen]);

  useEffect(() => {
    if (selectedStep !== 'members') return;
    if (!selectedTemplate) return;
    if (appliedTemplateMembersRef.current) return;

    const templateMembers = (selectedTemplate?.spec?.spec?.authorization?.defaultMembers ??
      []) as ManagedControlPlaneTemplate['spec']['spec']['authorization']['defaultMembers'];
    if (!templateMembers?.length) {
      appliedTemplateMembersRef.current = true;
      return;
    }

    const currentMembers = (getValues('members') ?? []) as Member[];

    let merged = currentMembers;
    if (user?.email && !currentMembers.some((m) => m.name === user.email)) {
      merged = [{ name: user.email, roles: [MCP_V2_DEFAULT_ROLE], kind: 'User' }, ...currentMembers];
    }

    const mappedFromTemplate: Member[] = templateMembers
      .map((m) => ({
        name: stripIdpPrefix(String(m?.name ?? ''), idpPrefix),
        // Templates use the v1 role vocabulary (admin / view).
        roles: [mapMemberRoleToClusterRole(m?.role)],
        kind: normalizeMemberKind(m?.kind),
      }))
      .filter((m) => !!m.name);

    const byName = new Map<string, Member>();
    merged.forEach((m) => m?.name && byName.set(m.name, m));
    mappedFromTemplate.forEach((m) => {
      if (m.name && !byName.has(m.name)) byName.set(m.name, m);
    });

    const normalizedMembers = Array.from(byName.values()).map((m) => ({
      ...m,
      // Roles the user already picked are RBAC role refs and must be kept as they are.
      roles: (m.roles ?? []).length ? m.roles : [MCP_V2_DEFAULT_ROLE],
    }));

    setValue('members', normalizedMembers, { shouldValidate: true });
    appliedTemplateMembersRef.current = true;
  }, [selectedStep, selectedTemplate, getValues, setValue, user?.email, normalizeMemberKind]);

  // Template application for components is handled inside the hook

  if (!isOpen) return null;

  return (
    <>
      <Dialog
        stretch
        header={
          <Bar
            startContent={
              <Title level="H5">{isEditMode ? t('editMCP.dialogTitle') : t('createMCP.dialogTitleControlPlane')}</Title>
            }
            endContent={
              <Button
                design="Transparent"
                icon="decline"
                tabIndex={-1}
                data-testid="dialog-header-close-button"
                tooltip={t('buttons.close')}
                onClick={selectedStep === 'success' ? resetFormAndClose : requestClose}
              />
            }
          />
        }
        open={isOpen}
        footer={
          <Bar
            design="Footer"
            endContent={
              <div className={styles.footer}>
                {selectedStep !== 'success' &&
                  (selectedStep === 'metadata' ? (
                    <Button design="Transparent" disabled={isSubmitting} icon="decline" onClick={requestClose}>
                      {t('buttons.cancel')}
                    </Button>
                  ) : (
                    <Button
                      disabled={isSubmitting || (selectedStep === 'members' && hasNoAssignedMembers)}
                      icon="navigation-left-arrow"
                      onClick={onBackClick}
                    >
                      {t('buttons.back')}
                    </Button>
                  ))}
                <Button
                  design="Emphasized"
                  disabled={
                    isSubmitting ||
                    (isEditMode && selectedStep === 'componentSelection' && !skipKpi && !hasPrefilledServices) ||
                    (selectedStep !== 'metadata' && selectedStep !== 'success' && hasNoAssignedMembers)
                  }
                  icon={selectedStep === 'summarize' ? (isEditMode ? 'save' : 'add') : undefined}
                  endIcon={
                    selectedStep !== 'summarize' && selectedStep !== 'success' ? 'navigation-right-arrow' : undefined
                  }
                  onClick={onNextClick}
                >
                  {nextButtonText[selectedStep]}
                </Button>
              </div>
            }
          />
        }
        data-testid="create-mcp-dialog"
        onClose={requestClose}
        onOpen={() => {
          setTimeout(() => {
            const host = document.querySelector('[data-testid="create-mcp-dialog"] #name');
            const target = (host?.shadowRoot?.querySelector('input') ?? host) as HTMLElement | null;
            target?.focus();
          }, 200);
        }}
      >
        <ErrorDialog ref={errorDialogRef} />
        <DiscardChangesConfirmationDialog
          open={isDiscardConfirmOpen}
          onCancel={() => setIsDiscardConfirmOpen(false)}
          onConfirm={confirmDiscardAndClose}
        />
        <Dialog open={isSubmitting} onClose={() => undefined}>
          <div className={styles.loadingModal}>
            <Icon name={isEditMode ? 'request' : 'create-entry-time'} className={styles.loadingModalIcon} />
            <BusyIndicator
              active
              text={t(isEditMode ? 'editMCP.updatingControlPlane' : 'createMCP.creatingControlPlane')}
            />
          </div>
        </Dialog>
        <SplitterLayout style={{ height: '100%' }}>
          <SplitterElement size="50%" style={{ paddingRight: '2rem' }}>
            <CustomWizard
              selectedStep={selectedStep}
              onBeforeStepChange={handleBeforeStepChange}
              onStepChange={(s) => setSelectedStep(s as WizardStepType)}
            >
              <CustomWizardStep
                icon={getStepIcon('metadata', 'create-form')}
                subtitleText={getStepSubtitle('metadata')}
                titleText={t('common.metadata')}
                disabled={isStepDisabled('metadata')}
                stepKey="metadata"
              >
                <div className={styles.metadataForm}>
                  <MetadataForm
                    key={metadataFormKey}
                    watch={watch}
                    setValue={setValue}
                    register={register}
                    errors={errors}
                    isEditMode={isEditMode}
                    disableChargingFields={!!selectedTemplate}
                    namePrefix={templateAffixes.namePrefix}
                    displayNamePrefix={templateAffixes.displayNamePrefix}
                    nameSuffix={templateAffixes.nameSuffix}
                    displayNameSuffix={templateAffixes.displayNameSuffix}
                    onAnyFieldChange={() => setActiveYamlTab('controlplane')}
                  />
                  {isDuplicateMode && (
                    <div className={styles.infoboxContainer}>
                      <Infobox size={'sm'}>
                        <Text>
                          <Trans
                            i18nKey="editMCP.duplicatingMCPInfo1"
                            components={{ span: <span className="mono-font" /> }}
                          />
                        </Text>
                        <Text>
                          <Trans i18nKey="editMCP.duplicatingMCPInfo2" components={{ b: <b /> }} />
                        </Text>
                      </Infobox>
                    </div>
                  )}
                </div>
              </CustomWizardStep>
              <CustomWizardStep
                icon={getStepIcon('members', 'user-edit')}
                subtitleText={getStepSubtitle('members')}
                titleText={t('common.members')}
                stepKey="members"
                disabled={isStepDisabled('members')}
              >
                <IdentityProvidersStep
                  members={members}
                  providers={extraProviders}
                  isValidationError={!!errors.members}
                  workspaceName={workspaceName}
                  projectName={projectName}
                  controlPlaneName={isEditMode ? name : undefined}
                  onMembersChange={setMembers}
                  onProvidersChange={setExtraProviders}
                  onAnyChange={() => setActiveYamlTab('controlplane')}
                />
              </CustomWizardStep>

              <CustomWizardStep
                icon={getStepIcon('componentSelection', 'add-product')}
                subtitleText={getStepSubtitle('componentSelection')}
                titleText={t('ServiceSelectionStep.stepTitle')}
                disabled={isStepDisabled('componentSelection')}
                stepKey="componentSelection"
              >
                {isEditMode && !skipKpi && isKpiLoading ? (
                  <BusyIndicator active delay={0} text={t('editMCP.loadingServices')} />
                ) : (
                  <ServiceSelectionStep
                    activeService={resolvedActiveService}
                    services={services}
                    showLandscaper={showLandscaper}
                    useManagedServicesQuery={useManagedServicesQuery}
                    footer={
                      <StaticEgressIpCheckBox
                        checked={!!staticEgressIp}
                        locked={isStaticEgressIpLocked}
                        onChange={(checked) => {
                          setValue('staticEgressIp', checked, { shouldValidate: true, shouldDirty: true });
                          setActiveYamlTab('controlplane');
                        }}
                      />
                    }
                    onActiveServiceChange={setActiveService}
                    onActiveTabChange={setActiveYamlTab}
                    onServicesChange={setServices}
                  />
                )}
              </CustomWizardStep>

              <CustomWizardStep
                stepKey="supportInfo"
                disabled={isStepDisabled('supportInfo')}
                icon={getStepIcon('supportInfo', 'activities')}
                subtitleText={getStepSubtitle('supportInfo')}
                titleText={t('SupportInfo.wizardStepTitle')}
              >
                <div className={styles.metadataForm}>
                  <SupportInfoForm
                    register={register}
                    watch={watch}
                    setValue={setValue}
                    parentProjectName={bareProjectName}
                    parentWorkspaceName={workspaceName}
                    onAnyFieldChange={() => setActiveYamlTab('controlplane')}
                  />
                </div>
              </CustomWizardStep>

              <CustomWizardStep
                icon={getStepIcon('summarize', 'activities')}
                subtitleText={getStepSubtitle('summarize')}
                titleText={t('common.summarize')}
                disabled={isStepDisabled('summarize')}
                stepKey="summarize"
              >
                <SummarizeStepV2
                  rawInput={rawInput}
                  services={services}
                  isEditMode={isEditMode}
                  initialServices={isEditMode ? initialServices : undefined}
                  initialCrossplaneProviders={isEditMode ? initialCrossplaneProviders : undefined}
                  onEditStep={(step) => setSelectedStep(step)}
                />
              </CustomWizardStep>
              <CustomWizardStep
                icon="message-success"
                titleText={t('common.success')}
                disabled={isStepDisabled('success')}
                stepKey="success"
              >
                {isEditMode ? (
                  <IllustratedBanner
                    illustrationName={IllustrationMessageType.SuccessScreen}
                    title={t('editMCP.titleText')}
                    subtitle={t('editMCP.subtitleText')}
                  />
                ) : (
                  <IllustratedBanner
                    illustrationName={IllustrationMessageType.SuccessScreen}
                    title={t('createMCP.titleText')}
                    subtitle={t('createMCP.subtitleText')}
                  />
                )}
              </CustomWizardStep>
            </CustomWizard>
          </SplitterElement>
          <SplitterElement size="50%" style={{ overflow: 'hidden', paddingLeft: '2rem' }}>
            {sharedYamlPreview}
          </SplitterElement>
        </SplitterLayout>
      </Dialog>
    </>
  );
};
