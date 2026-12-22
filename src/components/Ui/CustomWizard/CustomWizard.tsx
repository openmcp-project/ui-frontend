import { Children, FC, ReactElement, useCallback } from 'react';

import { type IconData, getIconDataSync } from '@ui5/webcomponents-base/dist/asset-registries/Icons.js';
import cx from 'clsx';

import { type CustomWizardStepProps } from './CustomWizardStep.tsx';
import styles from './CustomWizard.module.css';
import { Icon } from '../Icon';

interface CustomWizardProps {
  selectedStep: string;
  /**
   * Called when the user clicks a step header button, BEFORE navigation.
   * Return true to allow navigation, false to stay on the current step.
   * Errors will already be displayed via RHF formState (trigger was called by the caller).
   */
  onBeforeStepChange: (fromStep: string, toStep: string) => boolean | Promise<boolean>;
  /** Called after navigation is committed. Set the new selected step here. */
  onStepChange: (toStep: string) => void;
  children: ReactElement<CustomWizardStepProps> | ReactElement<CustomWizardStepProps>[];
}

function isIconRegistered(name: string): boolean {
  const data = getIconDataSync(name);
  return !!data && 'pathData' in data && !!(data as IconData).pathData;
}

export const CustomWizard: FC<CustomWizardProps> = ({ selectedStep, onBeforeStepChange, onStepChange, children }) => {
  const steps = Children.toArray(children) as ReactElement<CustomWizardStepProps>[];

  const handleStepClick = useCallback(
    async (targetKey: string) => {
      if (targetKey === selectedStep) return;
      const canNavigate = await onBeforeStepChange(selectedStep, targetKey);
      if (canNavigate) {
        onStepChange(targetKey);
      }
    },
    [selectedStep, onBeforeStepChange, onStepChange],
  );

  const selectedStepElement = steps.find((s) => s.props.stepKey === selectedStep);

  return (
    <div className={styles.wizard}>
      <nav aria-label="Wizard progress" className={styles.header}>
        {steps.map((step, i) => {
          const { stepKey, icon, titleText, subtitleText, disabled } = step.props;
          const isActive = stepKey === selectedStep;
          const hasError = !!subtitleText;
          const isCompleted = !isActive && !disabled && icon === 'accept';

          return (
            <div
              key={stepKey}
              className={cx(styles.stepWrapper, {
                [styles.stepActive]: isActive,
                [styles.stepDisabled]: disabled,
                [styles.stepHasError]: hasError && !isActive,
                [styles.stepCompleted]: isCompleted,
              })}
            >
              {i > 0 && <div className={styles.connector} aria-hidden />}
              <button
                aria-current={isActive ? 'step' : undefined}
                aria-label={titleText}
                className={styles.stepButton}
                disabled={disabled}
                type="button"
                onClick={() => void handleStepClick(stepKey)}
              >
                <div className={styles.stepCircle}>
                  {icon && isIconRegistered(icon) ? (
                    <Icon className={styles.stepIcon} name={icon} />
                  ) : (
                    <span className={styles.stepNumber}>{i + 1}</span>
                  )}
                </div>
                <div className={styles.stepMeta}>
                  <span className={styles.stepTitle}>{titleText}</span>
                  {subtitleText && !isActive && <span className={styles.stepSubtitle}>{subtitleText}</span>}
                </div>
              </button>
              {isActive && <div aria-hidden className={styles.activeBar} />}
            </div>
          );
        })}
      </nav>
      <div className={styles.content}>{selectedStepElement}</div>
    </div>
  );
};
