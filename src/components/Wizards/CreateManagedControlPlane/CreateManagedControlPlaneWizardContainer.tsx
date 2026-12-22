import { FC, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import IllustrationMessageType from '@ui5/webcomponents-fiori/dist/types/IllustrationMessageType.js';

import '@ui5/webcomponents-icons/dist/accept';
import '@ui5/webcomponents-icons/dist/activities';
import '@ui5/webcomponents-icons/dist/add';
import '@ui5/webcomponents-icons/dist/add-product';
import '@ui5/webcomponents-icons/dist/create-form';
import '@ui5/webcomponents-icons/dist/decline';
import '@ui5/webcomponents-icons/dist/navigation-left-arrow';
import '@ui5/webcomponents-icons/dist/navigation-right-arrow';
import '@ui5/webcomponents-icons/dist/save';
import '@ui5/webcomponents-icons/dist/user-edit';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { SplitterElement, SplitterLayout } from '@ui5/webcomponents-react';
import { Bar } from '../../Ui/Bar';
import { Button } from '../../Ui/Button';

import { SummarizeStep } from './SummarizeStep.tsx';
import { Trans, useTranslation } from 'react-i18next';
import { useAuthOnboarding as _useAuthOnboarding } from '../../../spaces/onboarding/auth/AuthContextOnboarding.tsx';
import { ErrorDialog, ErrorDialogHandle } from '../../Shared/ErrorMessageBox.tsx';
import { CreateDialogProps } from '../../Dialogs/CreateWorkspaceDialogContainer.tsx';
import { createManagedControlPlaneSchema } from '../../../lib/api/validations/schemas.ts';
import { Member, MemberRoles } from '../../../lib/api/types/shared/members.ts';
import {
  ComponentsListItem,
  CreateManagedControlPlane,
  replaceComponentsName,
} from '../../../lib/api/types/crate/createManagedControlPlane.ts';
import {
  CHARGING_TARGET_LABEL,
  CHARGING_TARGET_TYPE_LABEL,
  DISPLAY_NAME_ANNOTATION,
} from '../../../lib/api/types/shared/keyNames.ts';
import { OnCreatePayload } from '../../Dialogs/CreateProjectWorkspaceDialog.tsx';
import { idpPrefix } from '../../../utils/idpPrefix.ts';
import { APIError } from '../../../lib/api/error.ts';
import { MetadataForm } from '../../Dialogs/MetadataForm.tsx';
import { EditMembers } from '../../Members/EditMembers.tsx';
import { ComponentsSelectionContainer } from '../../ComponentsSelection/ComponentsSelectionContainer.tsx';
import { IllustratedBanner } from '../../Ui/IllustratedBanner/IllustratedBanner.tsx';
import { ManagedControlPlaneTemplate, noTemplateValue } from '../../../lib/api/types/templates/mcpTemplate.ts';
import { stripIdpPrefix } from '../../../utils/stripIdpPrefix.ts';
import { buildNameWithPrefixesAndSuffixes } from '../../../utils/buildNameWithPrefixesAndSuffixes.ts';
import {
  ManagedControlPlaneInterface,
  MCPComponentsSpec,
  MCPCrossplaneComponent,
  MCPVersionedComponent,
  MCPSubject,
} from '../../../lib/api/types/mcpResource.ts';
import { stringify } from 'yaml';
import { useComponentsSelectionData } from './useComponentsSelectionData.ts';
import { Infobox } from '../../Ui/Infobox/Infobox.tsx';
import { DiscardChangesConfirmationDialog } from '../DiscardChangesConfirmationDialog.tsx';
import styles from './CreateManagedControlPlaneWizardContainer.module.css';
import { useCreateManagedControlPlane as _useCreateManagedControlPlane } from '../../../hooks/useCreateManagedControlPlane.ts';
import { useUpdateManagedControlPlane as _useUpdateManagedControlPlane } from '../../../hooks/useUpdateManagedControlPlane.ts';
import { useComponentsQuery as _useComponentsQuery } from '../../../hooks/useComponentsQuery.ts';
import { useTelemetry } from '../../../lib/telemetry/telemetry.ts';
import { CustomWizard } from '../../Ui/CustomWizard/CustomWizard.tsx';
import { CustomWizardStep } from '../../Ui/CustomWizard/CustomWizardStep.tsx';
import { BusyIndicator } from '../../Ui/BusyIndicator';
import { Icon } from '../../Ui/Icon';
import { Text } from '../../Ui/Text';
import { Dialog } from '../../Ui/Dialog';

const YamlBlock = lazy(() => import('../../Yaml/YamlBlock.tsx').then((m) => ({ default: m.YamlBlock })));
const YamlDiff = lazy(() => import('../../Yaml/YamlDiff.tsx').then((m) => ({ default: m.YamlDiff })));

// Remap MCP components keys from internal replaceName back to originalName using replaceComponentsName mapping
const remapComponentsKeysToOriginalNames = (components: MCPComponentsSpec = {}): MCPComponentsSpec => {
  const remappedEntries = Object.entries(components).map(([key, value]) => {
    const mapping = replaceComponentsName.find((m) => m.replaceName === key);
    const newKey = mapping ? mapping.originalName : key;
    return [newKey, value] as const;
  });
  return Object.fromEntries(remappedEntries) as MCPComponentsSpec;
};

type CreateManagedControlPlaneWizardContainerProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  projectName?: string;
  workspaceName?: string;
  isEditMode?: boolean;
  isDuplicateMode?: boolean;
  initialTemplateName?: string;
  initialData?: ManagedControlPlaneInterface;
  initialSection?: WizardStepType;
  useCreateManagedControlPlane?: typeof _useCreateManagedControlPlane;
  useUpdateManagedControlPlane?: typeof _useUpdateManagedControlPlane;
  useAuthOnboarding?: typeof _useAuthOnboarding;
  useComponentsQuery?: typeof _useComponentsQuery;
};

export type WizardStepType = 'metadata' | 'members' | 'componentSelection' | 'summarize' | 'success';

const wizardStepOrder: WizardStepType[] = ['metadata', 'members', 'componentSelection', 'summarize', 'success'];

const stepFields: Record<WizardStepType, (keyof CreateDialogProps)[]> = {
  metadata: ['name', 'displayName', 'chargingTarget', 'chargingTargetType'],
  members: ['members'],
  componentSelection: ['componentsList'],
  summarize: [],
  success: [],
};

export const CreateManagedControlPlaneWizardContainer: FC<CreateManagedControlPlaneWizardContainerProps> = ({
  isOpen,
  setIsOpen,
  projectName = '',
  workspaceName = '',
  isEditMode = false,
  isDuplicateMode = false,
  initialTemplateName,
  initialData,
  initialSection,
  useCreateManagedControlPlane = _useCreateManagedControlPlane,
  useUpdateManagedControlPlane = _useUpdateManagedControlPlane,
  useAuthOnboarding = _useAuthOnboarding,
  useComponentsQuery = _useComponentsQuery,
}) => {
  const { t } = useTranslation();
  const telemetry = useTelemetry();
  const { user } = useAuthOnboarding();
  const errorDialogRef = useRef<ErrorDialogHandle>(null);
  const [selectedStep, setSelectedStep] = useState<WizardStepType>(initialSection ?? 'metadata');
  const [visitedSteps, setVisitedSteps] = useState<Set<WizardStepType>>(
    () => new Set(isEditMode ? (wizardStepOrder.filter((s) => s !== 'success') as WizardStepType[]) : ['metadata']),
  );
  const [metadataFormKey, setMetadataFormKey] = useState(0);

  const normalizeChargingTargetType = useCallback((val?: string | null) => (val ?? '').trim().toLowerCase(), []);
  const [initialMcpDataWhenInEditMode, setInitialMcpDataWhenInEditMode] = useState<CreateDialogProps>({
    name: '',
    displayName: '',
    chargingTarget: '',
    chargingTargetType: '',
    members: [],
    componentsList: [],
  });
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
      summarize: isEditMode ? t('buttons.update') : t('buttons.create'),
      success: t('buttons.close'),
    }),

    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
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

  // Seed a fresh create-mode form with the current user as the sole member. In edit mode the
  // prefill effect below runs after this one in the same commit and overwrites `members` with
  // the real role bindings, so it's excluded here to avoid a redundant, momentarily-wrong write.
  useEffect(() => {
    if (isEditMode || !user?.email || !isOpen) return;
    setValue('members', [{ name: user.email, roles: [MemberRoles.admin], kind: 'User' }]);
  }, [isEditMode, user?.email, isOpen, setValue]);

  // Clear transient metadata fields on close so a reopen starts blank.
  useEffect(() => {
    if (isOpen) return;
    clearFormFields();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisitedSteps(
      new Set(isEditMode ? (wizardStepOrder.filter((s) => s !== 'success') as WizardStepType[]) : ['metadata']),
    );
  }, [isOpen, isEditMode, clearFormFields]);

  const { mutate: createManagedControlPlane, loading: isCreatingMcp } = useCreateManagedControlPlane(
    projectName,
    workspaceName,
  );
  const { mutate: updateManagedControlPlane, loading: isUpdatingMcp } = useUpdateManagedControlPlane(
    projectName,
    workspaceName,
    initialData?.metadata?.name ?? '',
  );
  const isSubmitting = isEditMode ? isUpdatingMcp : isCreatingMcp;
  const componentsList = useWatch({ control, name: 'componentsList' });
  const watchedMembers = useWatch({ control, name: 'members' });
  const watchedName = useWatch({ control, name: 'name' });
  const watchedDisplayName = useWatch({ control, name: 'displayName' });
  const watchedChargingTarget = useWatch({ control, name: 'chargingTarget' });
  const watchedChargingTargetType = useWatch({ control, name: 'chargingTargetType' });

  const yamlNamespace = `${projectName}--ws-${workspaceName}`;
  const { finalName: yamlFinalName } = buildNameWithPrefixesAndSuffixes(
    watchedName ?? '',
    watchedDisplayName ?? '',
    templateAffixes,
  );

  const yamlString = useMemo(
    () =>
      stringify(
        CreateManagedControlPlane(
          yamlFinalName,
          yamlNamespace,
          {
            displayName: watchedDisplayName ?? '',
            chargingTarget: watchedChargingTarget ?? '',
            chargingTargetType: watchedChargingTargetType ?? '',
            members: watchedMembers ?? [],
            componentsList: componentsList ?? [],
          },
          idpPrefix,
          isEditMode ? initialData : undefined,
        ),
      ),

    [
      yamlFinalName,
      yamlNamespace,
      watchedDisplayName,
      watchedChargingTarget,
      watchedChargingTargetType,
      watchedMembers,
      componentsList,
      isEditMode,
      initialData,
    ],
  );

  const originalYamlString = useMemo(() => {
    if (!isEditMode) return '';
    return stringify(
      CreateManagedControlPlane(
        initialMcpDataWhenInEditMode.name,
        yamlNamespace,
        {
          displayName: initialMcpDataWhenInEditMode.displayName,
          chargingTarget: initialMcpDataWhenInEditMode.chargingTarget,
          chargingTargetType: initialMcpDataWhenInEditMode.chargingTargetType,
          members: initialMcpDataWhenInEditMode.members,
          componentsList: initialMcpDataWhenInEditMode.componentsList,
        },
        idpPrefix,
        initialData,
      ),
    );
  }, [isEditMode, initialMcpDataWhenInEditMode, yamlNamespace, initialData]);
  const hasMissingComponentVersions = useMemo(() => {
    const list = (componentsList ?? []) as ComponentsListItem[];
    return list.some(({ isSelected, selectedVersion }) => isSelected && !selectedVersion);
  }, [componentsList]);

  const handleCreateManagedControlPlane = useCallback(
    async ({ name, displayName, chargingTarget, members, chargingTargetType }: OnCreatePayload): Promise<boolean> => {
      try {
        const { finalName, finalDisplayName } = buildNameWithPrefixesAndSuffixes(name, displayName, templateAffixes);

        const normalizedType = (chargingTargetType ?? '').trim().toUpperCase();

        if (isEditMode) {
          await updateManagedControlPlane(
            CreateManagedControlPlane(
              initialData?.metadata?.name ?? '',
              `${projectName}--ws-${workspaceName}`,
              {
                displayName,
                chargingTarget,
                chargingTargetType,
                members,
                componentsList,
              },
              idpPrefix,
              initialData,
            ),
          );
        } else {
          await createManagedControlPlane(
            CreateManagedControlPlane(
              finalName,
              `${projectName}--ws-${workspaceName}`,
              {
                displayName: finalDisplayName,
                chargingTarget,
                chargingTargetType: normalizedType,
                members,
                componentsList,
              },
              idpPrefix,
            ),
          );
        }
        telemetry.track({ category: 'controlplane', action: isEditMode ? 'edited' : 'created', source: 'v1' });
        setSelectedStep('success');
        return true;
      } catch (e) {
        if (e instanceof APIError && errorDialogRef.current) {
          errorDialogRef.current.showErrorDialog(`${e.message}: ${JSON.stringify(e.info)}`);
        }
        return false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectName, workspaceName, componentsList, templateAffixes],
  );

  const handleBeforeStepChange = useCallback(
    async (fromStep: string, toStep: string): Promise<boolean> => {
      const fromIdx = wizardStepOrder.indexOf(fromStep as WizardStepType);
      const toIdx = wizardStepOrder.indexOf(toStep as WizardStepType);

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
      } else if (fromStep === 'componentSelection') {
        valid = (await trigger(stepFields.componentSelection)) && !hasMissingComponentVersions;
      } else {
        const fields = stepFields[fromStep as WizardStepType];
        valid = fields.length > 0 ? await trigger(fields) : true;
      }

      setVisitedSteps((prev) => new Set([...prev, fromStep as WizardStepType]));
      return valid;
    },
    [handleSubmit, trigger, hasMissingComponentVersions],
  );

  const onNextClick = useCallback(async () => {
    setVisitedSteps((prev) => new Set([...prev, selectedStep]));

    switch (selectedStep) {
      case 'metadata':
        handleSubmit(() => setSelectedStep('members'))();
        break;
      case 'members': {
        const membersValid = await trigger(stepFields.members);
        if (!membersValid) return;
        setSelectedStep('componentSelection');
        break;
      }
      case 'componentSelection': {
        const componentsValid = await trigger(stepFields.componentSelection);
        if (!componentsValid || hasMissingComponentVersions) return;
        setSelectedStep('summarize');
        break;
      }
      case 'summarize':
        if (isSubmitting) return;
        void handleCreateManagedControlPlane(getValues());
        break;
      case 'success':
        resetFormAndClose();
        break;
      default:
        break;
    }
  }, [
    selectedStep,
    handleSubmit,
    trigger,
    setSelectedStep,
    handleCreateManagedControlPlane,
    getValues,
    resetFormAndClose,
    hasMissingComponentVersions,
    isSubmitting,
  ]);

  const normalizeMemberRole = useCallback((roleInput?: string | null) => {
    const normalizedRole = (roleInput ?? '').toString().trim().toLowerCase();
    if (normalizedRole === 'admin' || normalizedRole === 'administrator') return MemberRoles.admin;
    if (normalizedRole === 'viewer' || normalizedRole === 'view' || normalizedRole === 'readonly') {
      return MemberRoles.view;
    }
    return MemberRoles.view;
  }, []);

  const setMembers = useCallback(
    (members: Member[]) => {
      setValue('members', members, { shouldValidate: true });
    },
    [setValue],
  );

  const setComponentsList = useCallback(
    (components: ComponentsListItem[]) => {
      setValue('componentsList', components, { shouldValidate: true });
    },
    [setValue],
  );

  const stepHasError = useCallback(
    (step: WizardStepType): boolean => {
      if (step === 'componentSelection') return hasMissingComponentVersions;
      return stepFields[step].some((field) => !!errors[field as keyof typeof errors]);
    },
    [errors, hasMissingComponentVersions],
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
      if (step === 'componentSelection' && hasMissingComponentVersions) return t('wizard.stepError.missingVersion');
      if (stepFields[step].some((f) => !!errors[f as keyof typeof errors])) return t('wizard.stepError.requiredFields');
      return undefined;
    },
    [visitedSteps, selectedStep, errors, hasMissingComponentVersions, t],
  );

  const isStepDisabled = useCallback(
    (step: WizardStepType): boolean => step === 'success' && selectedStep !== 'success',
    [selectedStep],
  );

  const onBackClick = useCallback(() => {
    const currentIndex = wizardStepOrder.indexOf(selectedStep);
    if (currentIndex > 0) {
      setSelectedStep(wizardStepOrder[currentIndex - 1]);
    }
  }, [selectedStep]);

  // Prepare initial selections for components when editing or duplicating
  const initialSelection = useMemo(() => {
    if (!isEditMode && !isDuplicateMode) return undefined;

    const originalComponentsMap: MCPComponentsSpec = initialData?.spec.components ?? {};
    const componentsMap = remapComponentsKeysToOriginalNames(originalComponentsMap);

    const selection: Record<string, { isSelected: boolean; version: string }> = {};
    (Object.keys(componentsMap) as (keyof MCPComponentsSpec)[]).forEach((key) => {
      if (key === 'apiServer') return;
      const value = componentsMap[key];
      if (key === 'crossplane') {
        const crossplane = (value as MCPCrossplaneComponent) ?? {};
        selection[key as string] = { isSelected: true, version: crossplane.version ?? '' };
        (crossplane.providers ?? []).forEach((prov) => {
          selection[prov.name] = { isSelected: true, version: prov.version ?? '' };
        });
      } else {
        const versioned = value as MCPVersionedComponent | undefined;
        if (versioned) {
          selection[key as string] = { isSelected: true, version: versioned.version ?? '' };
        }
      }
    });
    return selection;
  }, [isEditMode, isDuplicateMode, initialData]);

  // Prefill form when editing. Keyed off the resource's identity rather than its object
  // reference, and reset when closed, so: (a) a background refetch of the *same* resource
  // (new `initialData` object, same name+namespace) can't clobber in-progress edits, but
  // (b) a genuine reopen — even for the same resource — always re-prefills from live data.
  const editResourceKey = initialData
    ? `${initialData.metadata?.namespace ?? ''}/${initialData.metadata?.name ?? ''}`
    : undefined;
  const prefilledResourceRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!isOpen || !initialData) {
      prefilledResourceRef.current = undefined;
      return;
    }
    if (prefilledResourceRef.current === editResourceKey) return;
    prefilledResourceRef.current = editResourceKey;

    const roleBindings = initialData?.spec?.authorization?.roleBindings ?? [];
    const members: Member[] = roleBindings.flatMap((rb) =>
      (rb.subjects ?? []).map((s: MCPSubject) => ({
        kind: s.kind,
        name: s.kind === 'User' && s.name?.includes(':') ? s.name.split(':').slice(1).join(':') : s.name,
        roles: [normalizeMemberRole(rb.role)],
        namespace: s.namespace,
      })),
    );
    const name = initialData?.metadata?.name ?? '';
    const labels = (initialData?.metadata?.labels as unknown as Record<string, string>) ?? {};
    const annotations = (initialData?.metadata?.annotations as unknown as Record<string, string>) ?? {};
    const data = {
      name: isDuplicateMode && !!name ? `${name}${t('createMCP.copySuffix')}` : name,
      displayName: annotations?.[DISPLAY_NAME_ANNOTATION] ?? '',
      chargingTarget: labels?.[CHARGING_TARGET_LABEL] ?? '',
      chargingTargetType: labels?.[CHARGING_TARGET_TYPE_LABEL]?.toLowerCase() ?? '',
      members,
      componentsList: componentsList ?? [],
    };
    reset(data);

    setInitialMcpDataWhenInEditMode(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editResourceKey]);
  const normalizeMemberKind = useCallback((kindInput?: string | null) => {
    const normalizedKind = (kindInput ?? '').toString().trim().toLowerCase();
    return normalizedKind === 'serviceaccount' ? 'ServiceAccount' : 'User';
  }, []);

  const appliedTemplateMembersRef = useRef(false);
  const appliedTemplateComponentsRef = useRef(false);

  useEffect(() => {
    appliedTemplateMembersRef.current = false;
    appliedTemplateComponentsRef.current = false;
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
      merged = [{ name: user.email, roles: [MemberRoles.admin], kind: 'User' }, ...currentMembers];
    }

    const mappedFromTemplate: Member[] = templateMembers
      .map((m) => ({
        name: stripIdpPrefix(String(m?.name ?? ''), idpPrefix),
        roles: [normalizeMemberRole(m?.role)],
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
      roles: (m.roles ?? []).length
        ? m.roles.map((r) => normalizeMemberRole(r as unknown as string))
        : [MemberRoles.view],
    }));

    setValue('members', normalizedMembers, { shouldValidate: true });
    appliedTemplateMembersRef.current = true;
  }, [selectedStep, selectedTemplate, getValues, setValue, user?.email, normalizeMemberRole, normalizeMemberKind]);
  const {
    isLoading: componentsLoading,
    error: componentsError,
    templateDefaultsError,
  } = useComponentsSelectionData(
    selectedTemplate,
    initialSelection,
    (name: 'componentsList', value: ComponentsListItem[], options?: { shouldValidate?: boolean }) =>
      setValue(name, value, options),
    (components) =>
      setInitialMcpDataWhenInEditMode((prev) => ({
        ...prev,
        componentsList: components,
      })),
    useComponentsQuery,
  );
  // Template application for components is handled inside the hook

  if (!isOpen) return null;

  return (
    <>
      <Dialog
        stretch
        headerText={isEditMode ? t('editMCP.dialogTitle') : t('createMCP.dialogTitle')}
        open={isOpen}
        initialFocus="project-name-input"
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
                    <Button disabled={isSubmitting} icon="navigation-left-arrow" onClick={onBackClick}>
                      {t('buttons.back')}
                    </Button>
                  ))}
                <Button
                  design="Emphasized"
                  disabled={isSubmitting}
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
      >
        <ErrorDialog ref={errorDialogRef} />
        <DiscardChangesConfirmationDialog
          open={isDiscardConfirmOpen}
          onCancel={() => setIsDiscardConfirmOpen(false)}
          onConfirm={confirmDiscardAndClose}
        />
        <Dialog open={isSubmitting} onClose={() => undefined}>
          <div className={styles.loadingModal}>
            <Icon name={isEditMode ? 'synchronize' : 'add'} className={styles.loadingModalIcon} />
            <BusyIndicator active text={t(isEditMode ? 'editMCP.updating' : 'createMCP.creating')} />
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
                <EditMembers
                  members={watchedMembers}
                  isValidationError={!!errors.members}
                  requireAtLeastOneMember={false}
                  workspaceName={workspaceName}
                  projectName={projectName}
                  type={'mcp'}
                  onMemberChanged={setMembers}
                />
              </CustomWizardStep>
              <CustomWizardStep
                icon={getStepIcon('componentSelection', 'add-product')}
                subtitleText={getStepSubtitle('componentSelection')}
                titleText={t('common.componentSelection')}
                stepKey="componentSelection"
                disabled={isStepDisabled('componentSelection')}
              >
                {/* this condition is to remount the component from scratch to fix a bug with data loading */}
                {selectedStep === 'componentSelection' && (
                  <ComponentsSelectionContainer
                    componentsList={componentsList ?? []}
                    setComponentsList={setComponentsList}
                    isLoading={componentsLoading}
                    error={componentsError}
                    templateDefaultsError={templateDefaultsError || undefined}
                  />
                )}
              </CustomWizardStep>
              <CustomWizardStep
                icon={getStepIcon('summarize', 'activities')}
                subtitleText={getStepSubtitle('summarize')}
                titleText={t('common.summarize')}
                disabled={isStepDisabled('summarize')}
                stepKey="summarize"
              >
                <SummarizeStep
                  watch={watch}
                  workspaceName={workspaceName}
                  projectName={projectName}
                  componentsList={componentsList}
                />
              </CustomWizardStep>
              <CustomWizardStep
                icon="accept"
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
            <Suspense>
              {isEditMode ? (
                <YamlDiff originalYaml={originalYamlString} modifiedYaml={yamlString} absolutePosition />
              ) : (
                <YamlBlock
                  filename={`mcp_${yamlNamespace}_${yamlFinalName}`}
                  value={yamlString}
                  size="fill"
                  actions={[]}
                />
              )}
            </Suspense>
          </SplitterElement>
        </SplitterLayout>
      </Dialog>
    </>
  );
};
