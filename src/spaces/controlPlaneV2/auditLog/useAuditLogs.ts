import { useApiResource } from '../../../lib/api/useApiResource';
import { auditLogListPath, type BTPAuditLog } from './auditLog';

// SWR shares this workspace-level request across all V2 cards, not one request per card.
export function useAuditLogs(namespace: string) {
  return useApiResource<{ items: BTPAuditLog[] }>(
    { path: auditLogListPath(namespace) },
    { refreshInterval: 30000 },
    null,
    !namespace,
  );
}
