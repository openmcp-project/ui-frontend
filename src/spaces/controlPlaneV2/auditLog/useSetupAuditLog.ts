import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../../context/ToastContext';
import { APIError, isForbiddenError, isNotFoundError } from '../../../lib/api/error';
import { fetchApiServerJson } from '../../../lib/api/fetch';
import { generateCrateAPIConfig } from '../../../lib/api/types/apiConfig';
import {
  AUDIT_LOG_SETUP_LABEL,
  auditLogListPath,
  buildAuditLog,
  isAuditPolicy,
  type AuditLogInput,
  type BTPAuditLog,
} from './auditLog';

type Metadata = { name: string; namespace: string; labels?: Record<string, string> };
const config = generateCrateAPIConfig();
class AuditLogValidationError extends Error {}

async function getOptional<T>(path: string, jq?: string): Promise<T | undefined> {
  try {
    return await fetchApiServerJson<T>(path, config, jq);
  } catch (error) {
    if (error instanceof APIError && !isForbiddenError(error) && isNotFoundError(error)) return undefined;
    throw error;
  }
}

export function useSetupAuditLog() {
  const { t } = useTranslation();
  const toast = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const inFlight = useRef(false);
  const setupId = useRef(crypto.randomUUID());

  const setup = useCallback(
    async (input: AuditLogInput, name: string, namespace: string, existing?: BTPAuditLog) => {
      if (inFlight.current) throw new AuditLogValidationError(t('AuditLog.saving'));
      inFlight.current = true;
      setIsLoading(true);
      let resource = 'Secret';
      try {
        const corePath = `/api/v1/namespaces/${encodeURIComponent(namespace)}`;
        // Preflight both dependencies before writing. Only fetch Secret metadata, never its values.
        const secret = await getOptional<{ metadata: Metadata }>(
          `${corePath}/secrets/${encodeURIComponent(input.credentialsName)}`,
          '{metadata: .metadata}',
        );
        if (
          input.createCredentials
            ? secret && secret.metadata.labels?.[AUDIT_LOG_SETUP_LABEL] !== setupId.current
            : !secret
        ) {
          throw new AuditLogValidationError(
            t(input.createCredentials ? 'AuditLog.nameInUse' : 'AuditLog.referenceMissing', {
              name: input.credentialsName,
            }),
          );
        }
        resource = 'ConfigMap';
        const policy = await getOptional<{ metadata: Metadata; data?: { policy?: string } }>(
          `${corePath}/configmaps/${encodeURIComponent(input.policyName)}`,
        );
        if (
          input.createPolicy ? policy && policy.metadata.labels?.[AUDIT_LOG_SETUP_LABEL] !== setupId.current : !policy
        ) {
          throw new AuditLogValidationError(
            t(input.createPolicy ? 'AuditLog.nameInUse' : 'AuditLog.referenceMissing', { name: input.policyName }),
          );
        }
        if (!input.createPolicy && !isAuditPolicy(policy?.data?.policy ?? ''))
          throw new AuditLogValidationError(t('AuditLog.invalidPolicy'));
        const metadata = (resourceName: string) => ({
          name: resourceName,
          namespace,
          labels: { [AUDIT_LOG_SETUP_LABEL]: setupId.current },
        });
        if (input.createCredentials) {
          resource = 'Secret';
          const object = {
            apiVersion: 'v1',
            kind: 'Secret',
            metadata: metadata(input.credentialsName),
            type: 'Opaque',
            stringData: { user: input.user, password: input.password },
          };
          await fetchApiServerJson(
            `${corePath}/secrets${secret ? `/${encodeURIComponent(input.credentialsName)}` : ''}`,
            config,
            undefined,
            secret ? 'PATCH' : 'POST',
            JSON.stringify(object),
          );
        }
        if (input.createPolicy) {
          resource = 'ConfigMap';
          const object = {
            apiVersion: 'v1',
            kind: 'ConfigMap',
            metadata: metadata(input.policyName),
            data: { policy: input.policy },
          };
          await fetchApiServerJson(
            `${corePath}/configmaps${policy ? `/${encodeURIComponent(input.policyName)}` : ''}`,
            config,
            undefined,
            policy ? 'PATCH' : 'POST',
            JSON.stringify(object),
          );
        }
        resource = 'BTPAuditLog';
        const object = buildAuditLog(input, name, namespace);
        await fetchApiServerJson(
          `${auditLogListPath(namespace)}${existing ? `/${encodeURIComponent(name)}` : ''}`,
          config,
          undefined,
          existing ? 'PATCH' : 'POST',
          JSON.stringify(object),
        );
        toast.show(t('AuditLog.saved'));
      } catch (error) {
        // Kubernetes errors can echo submitted Secret values. Never show/log the raw response.
        const detail =
          error instanceof APIError
            ? t('AuditLog.httpError', { status: error.status })
            : error instanceof AuditLogValidationError
              ? error.message
              : t('AuditLog.networkError');
        const safeError = new Error(t('AuditLog.setupError', { resource, detail }));
        toast.show(safeError.message);
        throw safeError;
      } finally {
        inFlight.current = false;
        setIsLoading(false);
      }
    },
    [t, toast],
  );
  return { setup, isLoading };
}
