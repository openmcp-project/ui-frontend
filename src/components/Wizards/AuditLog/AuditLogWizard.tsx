import '@ui5/webcomponents-icons/dist/decline.js';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Bar,
  BusyIndicator,
  Button,
  CheckBox,
  Dialog,
  Form,
  FormGroup,
  Input,
  Label,
  Link,
  MessageStrip,
  Text,
  TextArea,
  Title,
} from '@ui5/webcomponents-react';
import { useId, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { stringify } from 'yaml';
import {
  buildAuditLog,
  createAuditLogSchema,
  type AuditLogInput,
  type BTPAuditLog,
} from '../../../spaces/controlPlaneV2/auditLog/auditLog';
import { DEFAULT_AUDIT_POLICY } from '../../../spaces/controlPlaneV2/auditLog/defaultAuditPolicy';
import { useLink } from '../../../lib/shared/useLink';
import { useSetupAuditLog as _useSetupAuditLog } from '../../../spaces/controlPlaneV2/auditLog/useSetupAuditLog';
import { CustomWizard } from '../../Ui/CustomWizard/CustomWizard';
import { CustomWizardStep } from '../../Ui/CustomWizard/CustomWizardStep';
import { DiscardChangesConfirmationDialog } from '../DiscardChangesConfirmationDialog';
import styles from './AuditLogWizard.module.css';

interface Props {
  name: string;
  namespace: string;
  existing?: BTPAuditLog;
  onClose: () => void;
  onSaved: () => void;
  useSetupAuditLog?: typeof _useSetupAuditLog;
}

type Step = 'connection' | 'policy' | 'review';
const steps: Step[] = ['connection', 'policy', 'review'];
const stepFields: Record<Step, (keyof AuditLogInput)[]> = {
  connection: ['serviceUrl', 'tenantId', 'credentialsName', 'createCredentials', 'user', 'password'],
  policy: ['policyName', 'createPolicy', 'policy'],
  review: [],
};

export function AuditLogWizard({
  name,
  namespace,
  existing,
  onClose,
  onSaved,
  useSetupAuditLog = _useSetupAuditLog,
}: Props) {
  const { t } = useTranslation();
  const { auditLoggingGuide } = useLink();
  const id = useId();
  const schema = useMemo(() => createAuditLogSchema(t), [t]);
  const {
    control,
    trigger,
    handleSubmit,
    resetField,
    formState: { errors, isDirty },
  } = useForm<AuditLogInput>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      serviceUrl: existing?.spec.serviceUrl ?? '',
      tenantId: existing?.spec.tenantId ?? '',
      credentialsName: existing?.spec.credentialsRef.name ?? `${name.slice(0, 220)}-audit-credentials`,
      policyName: existing?.spec.auditPolicyRef.name ?? `${name.slice(0, 220)}-audit-policy`,
      createCredentials: !existing,
      createPolicy: !existing,
      user: '',
      password: '',
      policy: DEFAULT_AUDIT_POLICY,
    },
  });
  const values = useWatch({ control }) as AuditLogInput;
  const [step, setStep] = useState<Step>('connection');
  const [discardOpen, setDiscardOpen] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const { setup, isLoading } = useSetupAuditLog();

  const requestClose = () => {
    if (isLoading) return;
    if (isDirty && !saved) setDiscardOpen(true);
    else onClose();
  };
  const navigate = async (from: string, to: string) => {
    if (isLoading || saved) return false;
    if (steps.indexOf(to as Step) < steps.indexOf(from as Step)) return true;
    return to === 'review' ? trigger() : trigger(stepFields.connection);
  };
  const next = async () => {
    const nextStep = steps[steps.indexOf(step) + 1];
    if (nextStep && (await navigate(step, nextStep))) setStep(nextStep);
  };
  const submit = handleSubmit(async (input) => {
    setError('');
    try {
      await setup(input, name, namespace, existing);
      resetField('password');
      resetField('user');
      setSaved(true);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('AuditLog.networkError'));
    }
  });

  const inputField = (
    fieldName: 'serviceUrl' | 'tenantId' | 'credentialsName' | 'policyName' | 'user' | 'password',
  ) => (
    <div className={styles.field}>
      <Label for={`${id}-${fieldName}`} required>
        {t(`AuditLog.${fieldName}`)}
      </Label>
      <Controller
        control={control}
        name={fieldName}
        render={({ field }) => (
          <Input
            id={`${id}-${fieldName}`}
            name={field.name}
            value={field.value}
            type={fieldName === 'password' ? 'Password' : 'Text'}
            disabled={isLoading}
            className={styles.input}
            valueState={errors[fieldName] ? 'Negative' : 'None'}
            valueStateMessage={<span>{errors[fieldName]?.message}</span>}
            data-testid={`audit-log-${fieldName}`}
            onInput={(event) => field.onChange(event.target.value)}
            onBlur={field.onBlur}
          />
        )}
      />
    </div>
  );

  const createToggle = (fieldName: 'createCredentials' | 'createPolicy') => (
    <Controller
      control={control}
      name={fieldName}
      render={({ field }) => (
        <CheckBox
          checked={field.value}
          disabled={isLoading}
          text={t(`AuditLog.${fieldName}`)}
          data-testid={`audit-log-${fieldName}`}
          onChange={(event) => field.onChange(event.target.checked)}
        />
      )}
    />
  );

  return (
    <>
      <Dialog
        open
        className={styles.dialog}
        initialFocus={`${id}-serviceUrl`}
        accessibleName={t(existing ? 'AuditLog.edit' : 'AuditLog.add')}
        header={
          <Bar
            startContent={<Title level="H3">{t(existing ? 'AuditLog.edit' : 'AuditLog.add')}</Title>}
            endContent={
              <Button
                icon="decline"
                design="Transparent"
                disabled={isLoading}
                tooltip={t('buttons.close')}
                onClick={requestClose}
              />
            }
          />
        }
        footer={
          <Bar
            design="Footer"
            endContent={
              saved ? (
                <Button design="Emphasized" onClick={onClose}>
                  {t('buttons.close')}
                </Button>
              ) : (
                <>
                  <Button design="Transparent" disabled={isLoading} onClick={requestClose}>
                    {t('buttons.cancel')}
                  </Button>
                  {step !== 'connection' && (
                    <Button disabled={isLoading} onClick={() => setStep(steps[steps.indexOf(step) - 1])}>
                      {t('buttons.back')}
                    </Button>
                  )}
                  <Button
                    design="Emphasized"
                    disabled={isLoading}
                    data-testid="audit-log-next"
                    onClick={() => (step === 'review' ? void submit() : void next())}
                  >
                    {t(step === 'review' ? 'AuditLog.save' : 'buttons.next')}
                  </Button>
                </>
              )
            }
          />
        }
        data-testid="audit-log-wizard"
        onBeforeClose={(event) => {
          event.preventDefault();
          requestClose();
        }}
      >
        <div className={styles.context}>
          <Text>{t('AuditLog.target', { name, namespace })}</Text>
          <Link href={auditLoggingGuide} target="_blank" rel="noopener noreferrer">
            {t('AuditLog.documentation')}
          </Link>
        </div>
        {saved ? (
          <MessageStrip design="Positive" hideCloseButton data-testid="audit-log-success">
            {t('AuditLog.saved')}
          </MessageStrip>
        ) : (
          <>
            <CustomWizard
              selectedStep={step}
              onBeforeStepChange={navigate}
              onStepChange={(value) => setStep(value as Step)}
            >
              <CustomWizardStep stepKey="connection" titleText={t('AuditLog.connection')}>
                <MessageStrip hideCloseButton>{t('AuditLog.prerequisite')}</MessageStrip>
                <Form>
                  <FormGroup headerText={t('AuditLog.connection')}>
                    {inputField('serviceUrl')}
                    {inputField('tenantId')}
                    {inputField('credentialsName')}
                    {createToggle('createCredentials')}
                    {values.createCredentials ? (
                      <>
                        {inputField('user')}
                        {inputField('password')}
                        <Text>{t('AuditLog.credentialsHelp')}</Text>
                      </>
                    ) : (
                      <Text>{t('AuditLog.reuseCredentialsHelp')}</Text>
                    )}
                  </FormGroup>
                </Form>
              </CustomWizardStep>
              <CustomWizardStep stepKey="policy" titleText={t('AuditLog.policyStep')}>
                <Form>
                  <FormGroup headerText={t('AuditLog.policyStep')}>
                    {inputField('policyName')}
                    {createToggle('createPolicy')}
                    {values.createPolicy ? (
                      <>
                        <Text>{t('AuditLog.policyHelp')}</Text>
                        <MessageStrip design="Critical" hideCloseButton>
                          {t('AuditLog.policyWarning')}
                        </MessageStrip>
                        <Label for={`${id}-policy`} required>
                          {t('AuditLog.policy')}
                        </Label>
                        <Controller
                          control={control}
                          name="policy"
                          render={({ field }) => (
                            <TextArea
                              id={`${id}-policy`}
                              value={field.value}
                              rows={14}
                              className={styles.policy}
                              disabled={isLoading}
                              valueState={errors.policy ? 'Negative' : 'None'}
                              valueStateMessage={<span>{errors.policy?.message}</span>}
                              data-testid="audit-log-policy"
                              onInput={(event) => field.onChange(event.target.value)}
                              onBlur={field.onBlur}
                            />
                          )}
                        />
                      </>
                    ) : (
                      <Text>{t('AuditLog.reusePolicyHelp')}</Text>
                    )}
                  </FormGroup>
                </Form>
              </CustomWizardStep>
              <CustomWizardStep stepKey="review" titleText={t('AuditLog.review')}>
                <Text>{t('AuditLog.reviewHelp')}</Text>
                <dl className={styles.summary}>
                  <dt>{t('AuditLog.credentialsName')}</dt>
                  <dd>
                    {values.credentialsName} ·{' '}
                    {t(values.createCredentials ? 'AuditLog.newResource' : 'AuditLog.existingResource')}
                  </dd>
                  <dt>{t('AuditLog.policyName')}</dt>
                  <dd>
                    {values.policyName} ·{' '}
                    {t(values.createPolicy ? 'AuditLog.newResource' : 'AuditLog.existingResource')}
                  </dd>
                </dl>
                <pre className={styles.preview} data-testid="audit-log-preview">
                  {stringify(buildAuditLog(values, name, namespace))}
                </pre>
                <MessageStrip hideCloseButton>{t('AuditLog.reviewNotice')}</MessageStrip>
              </CustomWizardStep>
            </CustomWizard>
            {error && (
              <div role="alert">
                <MessageStrip design="Negative" hideCloseButton data-testid="audit-log-error">
                  {error}
                </MessageStrip>
                <Text>{t('AuditLog.partialFailure')}</Text>
              </div>
            )}
            {isLoading && <BusyIndicator active delay={0} text={t('AuditLog.saving')} />}
          </>
        )}
      </Dialog>
      <DiscardChangesConfirmationDialog open={discardOpen} onCancel={() => setDiscardOpen(false)} onConfirm={onClose} />
    </>
  );
}
