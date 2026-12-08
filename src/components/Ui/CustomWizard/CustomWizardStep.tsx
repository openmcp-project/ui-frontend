import { ReactNode } from 'react';

export interface CustomWizardStepProps {
  stepKey: string;
  titleText: string;
  icon?: string;
  subtitleText?: string;
  disabled?: boolean;
  children?: ReactNode;
}

// Marker component — CustomWizard reads its props to build the header
// and renders its children when this step is selected.
export const CustomWizardStep = ({ children }: CustomWizardStepProps) => <>{children}</>;
