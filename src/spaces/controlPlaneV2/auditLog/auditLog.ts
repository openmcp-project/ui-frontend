import type { TFunction } from 'i18next';
import { parseDocument } from 'yaml';
import { z } from 'zod';

export const AUDIT_LOG_API_VERSION = 'auditlog.gardener.platformservices.open-control-plane.io/v1alpha1';
export const AUDIT_LOG_SETUP_LABEL = 'openmcp.cloud/audit-log-setup';

export interface BTPAuditLog {
  apiVersion: string;
  kind: 'BTPAuditLog';
  metadata: { name: string; namespace: string; deletionTimestamp?: string };
  spec: {
    auditPolicyRef: { name: string };
    credentialsRef: { name: string };
    serviceUrl: string;
    tenantId: string;
  };
  status?: { phase?: string; conditions?: { type: string; status: string }[] };
}

export const auditLogListPath = (namespace: string) =>
  `/apis/${AUDIT_LOG_API_VERSION}/namespaces/${encodeURIComponent(namespace)}/btpauditlogs`;

const policyRule = z.strictObject({
  level: z.enum(['None', 'Metadata', 'Request', 'RequestResponse']),
  users: z.array(z.string()).optional(),
  userGroups: z.array(z.string()).optional(),
  verbs: z.array(z.string()).optional(),
  namespaces: z.array(z.string()).optional(),
  nonResourceURLs: z.array(z.string()).optional(),
  resources: z
    .array(
      z.strictObject({
        group: z.string().optional(),
        resources: z.array(z.string()).optional(),
        resourceNames: z.array(z.string()).optional(),
      }),
    )
    .optional(),
  omitStages: z.array(z.enum(['RequestReceived', 'ResponseStarted', 'ResponseComplete', 'Panic'])).optional(),
  omitManagedFields: z.boolean().optional(),
});

const policySchema = z.strictObject({
  apiVersion: z.literal('audit.k8s.io/v1'),
  kind: z.literal('Policy'),
  rules: z.array(policyRule).min(1),
  omitStages: z.array(z.enum(['RequestReceived', 'ResponseStarted', 'ResponseComplete', 'Panic'])).optional(),
  omitManagedFields: z.boolean().optional(),
});

export function isAuditPolicy(value: string): boolean {
  try {
    const doc = parseDocument(value, { uniqueKeys: true });
    return doc.errors.length === 0 && policySchema.safeParse(doc.toJS({ maxAliasCount: 50 })).success;
  } catch {
    return false;
  }
}

export function createAuditLogSchema(t: TFunction) {
  const required = t('validationErrors.required');
  const resourceName = z
    .string()
    .trim()
    .min(1, required)
    .max(253)
    .regex(/^[a-z0-9](?:[-a-z0-9]*[a-z0-9])?(?:\.[a-z0-9](?:[-a-z0-9]*[a-z0-9])?)*$/, t('AuditLog.invalidName'));
  return z
    .object({
      serviceUrl: z.url({ protocol: /^https$/, message: t('AuditLog.invalidUrl') }).refine((value) => {
        try {
          const url = new URL(value);
          return !url.username && !url.password && !url.hash;
        } catch {
          return false;
        }
      }, t('AuditLog.invalidUrl')),
      tenantId: z.string().trim().min(1, required),
      credentialsName: resourceName,
      policyName: resourceName,
      createCredentials: z.boolean(),
      createPolicy: z.boolean(),
      user: z.string(),
      password: z.string(),
      policy: z.string(),
    })
    .superRefine((value, ctx) => {
      if (value.createCredentials) {
        if (!value.user.trim()) ctx.addIssue({ code: 'custom', path: ['user'], message: required });
        if (!value.password) ctx.addIssue({ code: 'custom', path: ['password'], message: required });
      }
      if (value.createPolicy && !isAuditPolicy(value.policy))
        ctx.addIssue({ code: 'custom', path: ['policy'], message: t('AuditLog.invalidPolicy') });
    });
}

export type AuditLogInput = z.infer<ReturnType<typeof createAuditLogSchema>>;

export function buildAuditLog(input: AuditLogInput, name: string, namespace: string): BTPAuditLog {
  return {
    apiVersion: AUDIT_LOG_API_VERSION,
    kind: 'BTPAuditLog',
    metadata: { name, namespace },
    spec: {
      auditPolicyRef: { name: input.policyName },
      credentialsRef: { name: input.credentialsName },
      serviceUrl: input.serviceUrl,
      tenantId: input.tenantId,
    },
  };
}
