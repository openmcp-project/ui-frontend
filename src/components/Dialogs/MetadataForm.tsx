import {
  Form,
  FormItem,
  Input,
  InputDomRef,
  Option,
  Select,
  SelectDomRef,
  Ui5CustomEvent,
} from '@ui5/webcomponents-react';
import { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CreateDialogProps } from './CreateWorkspaceDialogContainer.tsx';

import styles from './MetadataForm.module.css';
import { Label } from '../Ui/Label';

export interface MetadataFormProps {
  register: UseFormRegister<CreateDialogProps>;
  errors: FieldErrors<CreateDialogProps>;
  setValue: UseFormSetValue<CreateDialogProps>;
  requireChargingTarget?: boolean;
  watch: UseFormWatch<CreateDialogProps>;
  disableChargingFields?: boolean;
  namePrefix?: string;
  displayNamePrefix?: string;
  nameSuffix?: string;
  displayNameSuffix?: string;
  isEditMode?: boolean;
  /** Called whenever the user edits any field, e.g. to sync an external preview. */
  onAnyFieldChange?: () => void;
}

interface SelectOption {
  label: string;
  value: string;
}

export function MetadataForm({
  watch,
  register,
  errors,
  setValue,
  requireChargingTarget = false,
  isEditMode = false,
  disableChargingFields = false,
  namePrefix = '',
  displayNamePrefix = '',
  nameSuffix: propNameSuffix = '',
  displayNameSuffix: propDisplayNameSuffix = '',
  onAnyFieldChange,
}: MetadataFormProps) {
  const { t } = useTranslation();

  const handleChargingTargetTypeChange = (event: Ui5CustomEvent<SelectDomRef, { selectedOption: HTMLElement }>) => {
    const selectedOption = event.detail.selectedOption as HTMLElement;
    const value = selectedOption.dataset.value ?? '';
    setValue('chargingTargetType', value, { shouldValidate: true, shouldDirty: true });
    if (value === '') {
      setValue('chargingTarget', '', { shouldValidate: true, shouldDirty: true });
    }
    onAnyFieldChange?.();
  };

  const onChargingTargetInput = (e: Ui5CustomEvent<InputDomRef, { value: string }>) => {
    const value = typeof e.detail?.value === 'string' ? e.detail.value : (e.target.value ?? '');
    setValue('chargingTarget', value, { shouldValidate: true, shouldDirty: true });
    onAnyFieldChange?.();
  };

  const chargingTypes: SelectOption[] = [
    ...(!requireChargingTarget ? [{ label: t('common.notSelected'), value: '' }] : []),
    { label: t('common.btp'), value: 'btp' },
  ];

  const currentName = watch?.('name') ?? '';
  const currentDisplayName = watch?.('displayName') ?? '';

  const resolvedNamePrefix = (namePrefix || '').trim();
  const resolvedDisplayNamePrefix = (displayNamePrefix || '').trim();
  const resolvedNameSuffix = (propNameSuffix || '').trim();
  const resolvedDisplayNameSuffix = (propDisplayNameSuffix || '').trim();

  const computeCore = (full: string, prefix: string, suffix: string) => {
    let name = full ?? '';
    if (prefix && name.startsWith(prefix)) name = name.slice(prefix.length);
    if (suffix && name.endsWith(suffix)) name = name.slice(0, name.length - suffix.length);
    return name;
  };

  const nameCore = computeCore(currentName, resolvedNamePrefix, resolvedNameSuffix);
  const displayNameCore = computeCore(currentDisplayName, resolvedDisplayNamePrefix, resolvedDisplayNameSuffix);

  const onNameCoreInput = (e: Ui5CustomEvent<InputDomRef, { value: string }>) => {
    const middle = typeof e.detail?.value === 'string' ? e.detail.value : (e.target.value ?? '');
    setValue('name', `${resolvedNamePrefix}${middle}${resolvedNameSuffix}`, {
      shouldValidate: true,
      shouldDirty: true,
    });
    onAnyFieldChange?.();
  };

  const onDisplayNameCoreInput = (e: Ui5CustomEvent<InputDomRef, { value: string }>) => {
    const middle = typeof e.detail?.value === 'string' ? e.detail.value : (e.target.value ?? '');
    setValue('displayName', `${resolvedDisplayNamePrefix}${middle}${resolvedDisplayNameSuffix}`, {
      shouldValidate: true,
      shouldDirty: true,
    });
    onAnyFieldChange?.();
  };

  const affixWidth = (val?: string) => (val && val.length ? `${val.length + 1}ch` : 'auto');

  return (
    <Form labelSpan="S12 M12 L12 XL12" layout="S1 M1 L1 XL1">
      <FormItem labelContent={<Label required>{t('CreateProjectWorkspaceDialog.nameLabel')}</Label>}>
        {resolvedNamePrefix || resolvedNameSuffix ? (
          <div className={styles.affixRow}>
            {resolvedNamePrefix ? (
              <Input
                className={styles.input}
                id="namePrefix"
                value={resolvedNamePrefix}
                disabled
                style={{ width: affixWidth(resolvedNamePrefix) }}
              />
            ) : null}
            <input type="hidden" {...register('name')} value={currentName} readOnly />
            <Input
              className={styles.input}
              id="name"
              value={nameCore}
              valueState={errors.name ? 'Negative' : 'None'}
              valueStateMessage={<span>{errors.name?.message}</span>}
              required
              disabled={isEditMode}
              onInput={onNameCoreInput}
            />
            {resolvedNameSuffix ? (
              <Input
                className={styles.input}
                id="nameSuffix"
                value={resolvedNameSuffix}
                disabled
                style={{ width: affixWidth(resolvedNameSuffix) }}
              />
            ) : null}
          </div>
        ) : isEditMode ? (
          <div>
            <input type="hidden" {...register('name')} />
            <Input className={styles.input} id="name" value={currentName} required disabled />
          </div>
        ) : (
          <Input
            className={styles.input}
            id="name"
            {...register('name')}
            valueState={errors.name ? 'Negative' : 'None'}
            valueStateMessage={<span>{errors.name?.message}</span>}
            required
          />
        )}
      </FormItem>

      <FormItem labelContent={<Label>{t('CreateProjectWorkspaceDialog.displayNameLabel')}</Label>}>
        {resolvedDisplayNamePrefix || resolvedDisplayNameSuffix ? (
          <div className={styles.affixRow}>
            {resolvedDisplayNamePrefix ? (
              <Input
                className={styles.input}
                id="displayNamePrefix"
                value={resolvedDisplayNamePrefix}
                disabled
                style={{ width: affixWidth(resolvedDisplayNamePrefix) }}
              />
            ) : null}
            <input type="hidden" {...register('displayName')} value={currentDisplayName} readOnly />
            <Input
              className={styles.input}
              data-testid="display-name-input"
              id="displayName"
              value={displayNameCore}
              onInput={onDisplayNameCoreInput}
            />
            {resolvedDisplayNameSuffix ? (
              <Input
                className={styles.input}
                id="displayNameSuffix"
                value={resolvedDisplayNameSuffix}
                disabled
                style={{ width: affixWidth(resolvedDisplayNameSuffix) }}
              />
            ) : null}
          </div>
        ) : (
          <div>
            <input type="hidden" {...register('displayName')} value={currentDisplayName} readOnly />
            <Input
              id="displayName"
              className={styles.input}
              value={currentDisplayName}
              data-testid="display-name-input"
              onInput={onDisplayNameCoreInput}
            />
          </div>
        )}
      </FormItem>

      <FormItem labelContent={<Label>{t('CreateProjectWorkspaceDialog.chargingTargetTypeLabel')}</Label>}>
        <Select
          value={watch?.('chargingTargetType') ?? ''}
          id="chargingTargetType"
          className={styles.input}
          disabled={disableChargingFields}
          onChange={handleChargingTargetTypeChange}
        >
          {chargingTypes.map((option) => (
            <Option key={option.value} value={option.value} data-value={option.value}>
              {option.label}
            </Option>
          ))}
        </Select>
      </FormItem>

      <FormItem
        labelContent={
          <Label required={!!watch?.('chargingTargetType')}>
            {t('CreateProjectWorkspaceDialog.chargingTargetLabel')}
          </Label>
        }
      >
        <div>
          <input type="hidden" {...register('chargingTarget')} value={watch?.('chargingTarget') ?? ''} readOnly />
          <Input
            id="chargingTarget"
            className={styles.input}
            valueState={errors.chargingTarget ? 'Negative' : 'None'}
            valueStateMessage={<span>{errors.chargingTarget?.message}</span>}
            disabled={disableChargingFields || !watch?.('chargingTargetType')}
            value={watch?.('chargingTarget') ?? ''}
            onInput={onChargingTargetInput}
          />
        </div>
      </FormItem>
    </Form>
  );
}
