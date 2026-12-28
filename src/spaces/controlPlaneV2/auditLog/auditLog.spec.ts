import { describe, expect, it } from 'vitest';
import i18n from '../../../utils/i18n/i18n';
import {
  AUDIT_LOG_API_VERSION,
  buildAuditLog,
  createAuditLogSchema,
  isAuditPolicy,
  type AuditLogInput,
} from './auditLog';
import { DEFAULT_AUDIT_POLICY } from './defaultAuditPolicy';

const validAuditLogInput: AuditLogInput = {
  serviceUrl: 'https://audit.example.com',
  tenantId: 'tenant-id',
  credentialsName: 'audit-credentials',
  policyName: 'audit-policy',
  createCredentials: true,
  createPolicy: true,
  user: 'audit-user',
  password: 'private-password',
  policy: DEFAULT_AUDIT_POLICY,
};

describe('audit log input', () => {
  const schema = createAuditLogSchema(i18n.t);

  it('accepts the recommended policy and complete connection details', () => {
    expect(schema.safeParse(validAuditLogInput).success).toBe(true);
    expect(isAuditPolicy(DEFAULT_AUDIT_POLICY)).toBe(true);
  });

  it.each([
    '',
    'not a URL',
    'http://audit.example.com',
    'https://user:password@audit.example.com',
    'https://audit.example.com/#secret',
  ])('rejects unsafe service URL %s without throwing', (serviceUrl) => {
    expect(schema.safeParse({ ...validAuditLogInput, serviceUrl }).success).toBe(false);
  });

  it.each(['', 'Name', 'a/b', '-invalid', 'invalid.', 'a'.repeat(254)])(
    'rejects invalid resource name %s',
    (credentialsName) => {
      expect(schema.safeParse({ ...validAuditLogInput, credentialsName }).success).toBe(false);
    },
  );

  it('requires credentials only when creating a Secret', () => {
    const input = { ...validAuditLogInput, user: '', password: '' };
    expect(schema.safeParse(input).success).toBe(false);
    expect(schema.safeParse({ ...input, createCredentials: false }).success).toBe(true);
  });

  it.each([
    '',
    'policy: [',
    'apiVersion: v1\nkind: ConfigMap',
    'apiVersion: audit.k8s.io/v1\nkind: Policy\nrules: []',
    'apiVersion: audit.k8s.io/v1\nkind: Policy\nrules:\n  - level: Invalid',
    'apiVersion: audit.k8s.io/v1\nkind: Policy\nrules:\n  - level: Metadata\n    users: not-an-array',
    'apiVersion: audit.k8s.io/v1\nkind: Policy\nkind: Policy\nrules:\n  - level: Metadata',
  ])('rejects invalid policy %s', (policy) => {
    expect(isAuditPolicy(policy)).toBe(false);
    expect(schema.safeParse({ ...validAuditLogInput, policy }).success).toBe(false);
  });

  it('does not require policy text when reusing a ConfigMap', () => {
    expect(schema.safeParse({ ...validAuditLogInput, createPolicy: false, policy: '' }).success).toBe(true);
  });

  it('rejects misspelled policy rule keys rather than silently broadening what is logged', () => {
    expect(
      isAuditPolicy('apiVersion: audit.k8s.io/v1\nkind: Policy\nrules:\n  - level: Metadata\n    verbz: [create]'),
    ).toBe(false);
  });

  it('builds the documented V2 resource without any credentials', () => {
    const resource = buildAuditLog(validAuditLogInput, 'my-cp', 'project-test--ws-default');
    expect(resource).toEqual({
      apiVersion: AUDIT_LOG_API_VERSION,
      kind: 'BTPAuditLog',
      metadata: { name: 'my-cp', namespace: 'project-test--ws-default' },
      spec: {
        auditPolicyRef: { name: 'audit-policy' },
        credentialsRef: { name: 'audit-credentials' },
        serviceUrl: 'https://audit.example.com',
        tenantId: 'tenant-id',
      },
    });
    expect(JSON.stringify(resource)).not.toContain(validAuditLogInput.password);
    expect(JSON.stringify(resource)).not.toContain(validAuditLogInput.user);
  });
});
