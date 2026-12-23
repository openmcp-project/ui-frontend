import { SplitterElement, SplitterLayout } from '@ui5/webcomponents-react';
import { Bar } from '../Ui/Bar';
import { MessageStrip } from '../Ui/MessageStrip';
import { Button } from '../Ui/Button';

import '@ui5/webcomponents-icons/dist/activities';
import '@ui5/webcomponents-icons/dist/add';
import '@ui5/webcomponents-icons/dist/create-form';
import '@ui5/webcomponents-icons/dist/decline';
import '@ui5/webcomponents-icons/dist/navigation-left-arrow';
import '@ui5/webcomponents-icons/dist/navigation-right-arrow';
import '@ui5/webcomponents-icons/dist/save';
import '@ui5/webcomponents-icons/dist/user-edit';

import { Member } from '../../lib/api/types/shared/members';
import { ErrorDialog, ErrorDialogHandle } from '../Shared/ErrorMessageBox.tsx';

import { FormEvent, useCallback, useState } from 'react';

import { EditMembers } from '../Members/EditMembers.tsx';

import { useTranslation } from 'react-i18next';

import { FieldErrors, UseFormHandleSubmit, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form';
import { useYamlPreview } from '../../hooks/useYamlPreview.ts';
import { useProjectMembers as _useProjectMembers } from '../../spaces/onboarding/hooks/useProjectMembers.ts';
import { projectnameToNamespace } from '../../utils/index.ts';
import { CreateDialogProps } from './CreateWorkspaceDialogContainer.tsx';
import { MetadataForm } from './MetadataForm.tsx';
import { SupportInfoForm } from './SupportInfoForm.tsx';
import { CustomWizard } from '../Ui/CustomWizard/CustomWizard.tsx';
import { CustomWizardStep } from '../Ui/CustomWizard/CustomWizardStep.tsx';
import { ProjectWorkspaceYamlPreview } from './ProjectWorkspaceYamlPreview.tsx';
import { DiscardChangesConfirmationDialog } from '../Wizards/DiscardChangesConfirmationDialog.tsx';
import { BusyIndicator } from '../Ui/BusyIndicator';
import { Title } from '../Ui/Title';
import { Dialog } from '../Ui/Dialog';

export type OnCreatePayload = Omit<CreateDialogProps, 'componentsList'>;

interface FormHandles {
  register: UseFormRegister<CreateDialogProps>;
  errors: FieldErrors<CreateDialogProps>;
  setValue: UseFormSetValue<CreateDialogProps>;
  watch: UseFormWatch<CreateDialogProps>;
  handleSubmit?: UseFormHandleSubmit<CreateDialogProps>;
}

export interface CreateProjectWorkspaceDialogProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  titleText: string;
  onCreate: (e?: FormEvent<HTMLFormElement> | undefined) => void;
  errorDialogRef: React.RefObject<ErrorDialogHandle | null>;
  members: Member[];
  form: FormHandles;
  projectName?: string;
  type: 'workspace' | 'project';
  isMetadataValid?: boolean;
  isLoading?: boolean;
  isEditMode?: boolean;
  isDirty?: boolean;
  initialStep?: Step;
  useProjectMembers?: typeof _useProjectMembers;
}

export type Step = 'metadata' | 'members' | 'supportInfo';

const stepOrder: Step[] = ['metadata', 'members', 'supportInfo'];

export function CreateProjectWorkspaceDialog({
  isOpen,
  setIsOpen,
  titleText,
  onCreate,
  errorDialogRef,
  members,
  form: { register, errors, setValue, watch, handleSubmit },
  projectName,
  type,
  isMetadataValid = true,
  isLoading = false,
  isEditMode = false,
  isDirty = false,
  initialStep = 'metadata',
  useProjectMembers,
}: CreateProjectWorkspaceDialogProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>(initialStep);
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);

  const canSave = isMetadataValid && members.length > 0;

  const setMembers = (members: Member[]) => setValue('members', members);

  const projectNamespace = projectName ? projectnameToNamespace(projectName) : undefined;
  const [
    name = '',
    displayName = '',
    chargingTarget = '',
    chargingTargetType = '',
    supportLandscape = '',
    supportServiceIds = '',
    supportSecurityContacts = '',
    supportOpsContacts = '',
  ] = watch([
    'name',
    'displayName',
    'chargingTarget',
    'chargingTargetType',
    'supportLandscape',
    'supportServiceIds',
    'supportSecurityContacts',
    'supportOpsContacts',
  ]);
  const yamlString = useYamlPreview(
    {
      name,
      displayName,
      chargingTarget,
      chargingTargetType,
      members,
      supportLandscape,
      supportServiceIds,
      supportSecurityContacts,
      supportOpsContacts,
    },
    type,
    projectNamespace,
  );
  const resourceName = name || 'new';

  const [initialYaml] = useState<string | null>(() => (isEditMode ? yamlString : null));

  const handleBeforeStepChange = useCallback(
    async (fromStep: string, toStep: string): Promise<boolean> => {
      const fromIdx = stepOrder.indexOf(fromStep as Step);
      const toIdx = stepOrder.indexOf(toStep as Step);
      if (fromStep === 'members' && members.length === 0) return false;
      if (toIdx <= fromIdx) return true;
      if (fromStep === 'metadata') {
        if (!handleSubmit) return isMetadataValid;
        return new Promise<boolean>((resolve) => {
          handleSubmit(
            () => resolve(true),
            () => resolve(false),
          )();
        });
      }
      if (fromStep === 'members') return members.length > 0;
      return true;
    },
    [handleSubmit, isMetadataValid, members],
  );

  const requestClose = useCallback(() => {
    if (isDirty) {
      setIsDiscardConfirmOpen(true);
    } else {
      setStep(initialStep);
      setIsOpen(false);
    }
  }, [isDirty, initialStep, setIsOpen]);

  const confirmDiscardAndClose = useCallback(() => {
    setIsDiscardConfirmOpen(false);
    setStep(initialStep);
    setIsOpen(false);
  }, [initialStep, setIsOpen]);

  const goToMembers = () => handleSubmit?.(() => setStep('members'))?.();

  return (
    <>
      <Dialog
        stretch
        header={
          <Bar
            startContent={<Title level="H5">{titleText}</Title>}
            endContent={
              <Button
                design="Transparent"
                icon="decline"
                tabIndex={-1}
                data-testid="dialog-header-close-button"
                tooltip={t('buttons.close')}
                onClick={requestClose}
              />
            }
          />
        }
        open={isOpen}
        data-testid={`create-${type}-dialog`}
        footer={
          <Bar
            design="Footer"
            endContent={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button design="Transparent" icon="decline" onClick={requestClose}>
                  {t('CreateProjectWorkspaceDialog.cancelButton')}
                </Button>
                {step !== 'metadata' && (
                  <Button
                    disabled={step === 'members' && members.length === 0}
                    icon="navigation-left-arrow"
                    onClick={() => setStep(step === 'supportInfo' ? 'members' : 'metadata')}
                  >
                    {t('buttons.back')}
                  </Button>
                )}
                {step === 'metadata' ? (
                  <>
                    {isEditMode && (
                      <BusyIndicator active={isLoading} size="S">
                        <Button
                          design="Emphasized"
                          icon="save"
                          disabled={isLoading || !canSave}
                          onClick={() => onCreate()}
                        >
                          {t('CreateProjectWorkspaceDialog.saveButton')}
                        </Button>
                      </BusyIndicator>
                    )}
                    <Button
                      design={isEditMode ? 'Default' : 'Emphasized'}
                      endIcon="navigation-right-arrow"
                      disabled={!isMetadataValid}
                      onClick={goToMembers}
                    >
                      {t('buttons.next')}
                    </Button>
                  </>
                ) : step === 'members' ? (
                  <>
                    {isEditMode && (
                      <BusyIndicator active={isLoading} size="S">
                        <Button
                          design="Emphasized"
                          icon="save"
                          disabled={isLoading || !canSave}
                          onClick={() => onCreate()}
                        >
                          {t('CreateProjectWorkspaceDialog.saveButton')}
                        </Button>
                      </BusyIndicator>
                    )}
                    <Button
                      design={isEditMode ? 'Default' : 'Emphasized'}
                      endIcon="navigation-right-arrow"
                      disabled={members.length === 0}
                      onClick={() => setStep('supportInfo')}
                    >
                      {t('buttons.next')}
                    </Button>
                  </>
                ) : (
                  <BusyIndicator active={isLoading} size="S">
                    <Button
                      design="Emphasized"
                      icon={isEditMode ? 'save' : 'add'}
                      disabled={isLoading || (isEditMode ? !canSave : false)}
                      onClick={() => onCreate()}
                    >
                      {isEditMode
                        ? t('CreateProjectWorkspaceDialog.saveButton')
                        : t('CreateProjectWorkspaceDialog.createButton')}
                    </Button>
                  </BusyIndicator>
                )}
              </div>
            }
          />
        }
        onClose={requestClose}
        onOpen={() => {
          if (step !== 'metadata') return;
          setTimeout(() => {
            const host = document.querySelector(`[data-testid="create-${type}-dialog"] #name`);
            const target = (host?.shadowRoot?.querySelector('input') ?? host) as HTMLElement | null;
            target?.focus();
          }, 200);
        }}
      >
        <SplitterLayout style={{ height: '100%' }}>
          <SplitterElement size="50%">
            <CustomWizard
              selectedStep={step}
              onBeforeStepChange={handleBeforeStepChange}
              onStepChange={(s) => setStep(s as Step)}
            >
              <CustomWizardStep
                stepKey="metadata"
                icon="create-form"
                titleText={t('CreateProjectWorkspaceDialog.metadataHeader')}
              >
                <MetadataForm
                  errors={errors}
                  register={register}
                  requireChargingTarget={type === 'project'}
                  setValue={setValue}
                  watch={watch}
                  isEditMode={isEditMode}
                />
              </CustomWizardStep>
              <CustomWizardStep
                stepKey="members"
                disabled={!isMetadataValid}
                icon="user-edit"
                titleText={t('CreateProjectWorkspaceDialog.membersHeader')}
              >
                {members.length === 0 && (
                  <MessageStrip design="Negative" hideCloseButton style={{ marginBottom: '1rem' }}>
                    {t('CreateProjectWorkspaceDialog.membersRequired')}
                  </MessageStrip>
                )}
                <EditMembers
                  isValidationError={!!errors.members}
                  members={members}
                  projectName={projectName}
                  type={type}
                  onMemberChanged={setMembers}
                />
              </CustomWizardStep>
              <CustomWizardStep
                stepKey="supportInfo"
                disabled={!canSave}
                icon="activities"
                titleText={t('SupportInfo.wizardStepTitle')}
              >
                <SupportInfoForm
                  register={register}
                  watch={watch}
                  setValue={setValue}
                  parentProjectName={type === 'workspace' ? projectName : undefined}
                  useProjectMembers={useProjectMembers}
                />
              </CustomWizardStep>
            </CustomWizard>
          </SplitterElement>

          <SplitterElement size="50%" style={{ overflow: 'hidden' }}>
            <ProjectWorkspaceYamlPreview
              filename={`${type}-${resourceName}`}
              type={type}
              yamlString={yamlString}
              isEditMode={isEditMode}
              initialYaml={initialYaml ?? undefined}
            />
          </SplitterElement>
        </SplitterLayout>
      </Dialog>
      <DiscardChangesConfirmationDialog
        open={isDiscardConfirmOpen}
        onCancel={() => setIsDiscardConfirmOpen(false)}
        onConfirm={confirmDiscardAndClose}
      />
      <ErrorDialog ref={errorDialogRef} />
    </>
  );
}
