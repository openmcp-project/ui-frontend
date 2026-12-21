import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { Dialog } from '@ui5/webcomponents-react';
import { Bar } from '../Ui/Bar';
import { Button } from '../Ui/Button';
import { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from '../Ui/Text';

interface DiscardChangesConfirmationDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DiscardChangesConfirmationDialog: FC<DiscardChangesConfirmationDialogProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      headerText={t('discardChangesDialog.title')}
      footer={
        <Bar
          design="Footer"
          endContent={
            <>
              <Button design="Transparent" onClick={onCancel}>
                {t('discardChangesDialog.cancelButton')}
              </Button>
              <Button design={ButtonDesign.Negative} data-testid="confirm-discard-changes-button" onClick={onConfirm}>
                {t('discardChangesDialog.confirmButton')}
              </Button>
            </>
          }
        />
      }
      onClose={onCancel}
    >
      <Text>{t('discardChangesDialog.message')}</Text>
    </Dialog>
  );
};
