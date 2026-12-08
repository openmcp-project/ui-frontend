import {
  Bar,
  BusyIndicator,
  Button,
  Dialog,
  FormGroup,
  SplitterElement,
  SplitterLayout,
} from '@ui5/webcomponents-react';

import '@ui5/webcomponents-icons/dist/decline';
import '@ui5/webcomponents-icons/dist/save';
import '@ui5/webcomponents-icons/dist/navigation-right-arrow';
import '@ui5/webcomponents-icons/dist/navigation-left-arrow';
import '@ui5/webcomponents-icons/dist/add';

import { Member } from '../../lib/api/types/shared/members';
import { ErrorDialog, ErrorDialogHandle } from '../Shared/ErrorMessageBox.tsx';

import { FormEvent, Suspense, lazy, useCallback, useState } from 'react';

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

const YamlBlock = lazy(() => import('../Yaml/YamlBlock.tsx').then((m) => ({ default: m.YamlBlock })));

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
  initialStep = 'metadata',
  useProjectMembers,
}: CreateProjectWorkspaceDialogProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>(initialStep);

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

  const handleBeforeStepChange = useCallback(
    async (fromStep: string, toStep: string): Promise<boolean> => {
      const fromIdx = stepOrder.indexOf(fromStep as Step);
      const toIdx = stepOrder.indexOf(toStep as Step);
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

  const onClose = () => {
    setStep(initialStep);
    setIsOpen(false);
  };

  const goToMembers = () => handleSubmit?.(() => setStep('members'))?.();

  return (
    <>
      <Dialog
        stretch
        headerText={titleText}
        open={isOpen}
        initialFocus="name"
        footer={
          <Bar
            design="Footer"
            endContent={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button design="Transparent" icon="decline" onClick={onClose}>
                  {t('CreateProjectWorkspaceDialog.cancelButton')}
                </Button>
                {isEditMode ? (
                  <>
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
                  </>
                ) : step === 'metadata' ? (
                  <Button
                    design="Emphasized"
                    endIcon="navigation-right-arrow"
                    disabled={!isMetadataValid}
                    onClick={goToMembers}
                  >
                    {t('buttons.next')}
                  </Button>
                ) : step === 'members' ? (
                  <>
                    <Button icon="navigation-left-arrow" onClick={() => setStep('metadata')}>
                      {t('buttons.back')}
                    </Button>
                    <Button
                      design="Emphasized"
                      endIcon="navigation-right-arrow"
                      disabled={members.length === 0}
                      onClick={() => setStep('supportInfo')}
                    >
                      {t('buttons.next')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button icon="navigation-left-arrow" onClick={() => setStep('members')}>
                      {t('buttons.back')}
                    </Button>
                    <BusyIndicator active={isLoading} size="S">
                      <Button design="Emphasized" icon="add" disabled={isLoading} onClick={() => onCreate()}>
                        {t('CreateProjectWorkspaceDialog.createButton')}
                      </Button>
                    </BusyIndicator>
                  </>
                )}
              </div>
            }
          />
        }
        onClose={onClose}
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
                <FormGroup>
                  <EditMembers
                    isValidationError={!!errors.members}
                    members={members}
                    projectName={projectName}
                    type={type}
                    onMemberChanged={setMembers}
                  />
                </FormGroup>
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
            <Suspense fallback={<BusyIndicator active size="M" style={{ margin: 'auto' }} />}>
              <YamlBlock filename={`${type}-${resourceName}`} value={yamlString} size="fill" actions={[]} />
            </Suspense>
          </SplitterElement>
        </SplitterLayout>
      </Dialog>
      <ErrorDialog ref={errorDialogRef} />
    </>
  );
}
