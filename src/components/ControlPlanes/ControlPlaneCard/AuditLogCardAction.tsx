import archiveIcon from '@ui5/webcomponents-icons/dist/shelf.js';
import { Button } from '@ui5/webcomponents-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSWRConfig } from 'swr';
import { auditLogListPath } from '../../../spaces/controlPlaneV2/auditLog/auditLog';
import { useAuditLogs as _useAuditLogs } from '../../../spaces/controlPlaneV2/auditLog/useAuditLogs';
import { useSetupAuditLog as _useSetupAuditLog } from '../../../spaces/controlPlaneV2/auditLog/useSetupAuditLog';
import { AuditLogWizard } from '../../Wizards/AuditLog/AuditLogWizard';

interface Props {
  name: string;
  namespace: string;
  disabled?: boolean;
  useAuditLogs?: typeof _useAuditLogs;
  useSetupAuditLog?: typeof _useSetupAuditLog;
}

export function AuditLogCardAction({
  name,
  namespace,
  disabled,
  useAuditLogs = _useAuditLogs,
  useSetupAuditLog,
}: Props) {
  const { t } = useTranslation();
  const { data, error, isLoading } = useAuditLogs(namespace);
  const { mutate } = useSWRConfig();
  const [open, setOpen] = useState(false);
  const existing = data?.items.find((item) => item.metadata.name === name);
  const ready = existing?.status?.conditions?.some(
    (condition) => condition.type === 'Ready' && condition.status === 'True',
  );
  const label = error
    ? 'AuditLog.unavailable'
    : isLoading
      ? 'AuditLog.loading'
      : existing
        ? ready
          ? 'AuditLog.ready'
          : 'AuditLog.configured'
        : 'AuditLog.add';

  return (
    <>
      <Button
        icon={archiveIcon}
        design="Transparent"
        disabled={disabled || isLoading || !!error || !!existing?.metadata.deletionTimestamp}
        tooltip={t(existing ? 'AuditLog.edit' : label)}
        accessibleName={t(label)}
        data-testid="audit-log-card-action"
        onClick={() => setOpen(true)}
      />
      {open && (
        <AuditLogWizard
          name={name}
          namespace={namespace}
          existing={existing}
          useSetupAuditLog={useSetupAuditLog}
          onClose={() => setOpen(false)}
          onSaved={() => {
            // Do not turn a successful save into a wizard failure if a subsequent status fetch fails.
            void mutate((key) => Array.isArray(key) && key[0] === auditLogListPath(namespace)).catch(() => undefined);
          }}
        />
      )}
    </>
  );
}
