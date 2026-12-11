import { describe, it, expect } from 'vitest';
import { buildMcpV2GraphQLInput, stripEmptyAnnotations } from './controlPlaneV2GraphQLInput.ts';
import { McpV2Input } from '../../mcp/schemas/mcpV2Input.schema.ts';

const baseInput: McpV2Input = {
  name: 'my-mcp',
  namespace: 'project-x--ws-y',
  roleBindings: [
    {
      roleRefs: [{ kind: 'ClusterRole', name: 'cluster-admin' }],
      subjects: [{ kind: 'User', name: 'alice' }],
    },
  ],
  extraProviders: [],
};

describe('buildMcpV2GraphQLInput', () => {
  it('persists the display name as an annotation without changing the resource name', () => {
    const result = buildMcpV2GraphQLInput({ ...baseInput, displayName: 'My Control Plane' });
    expect(result.metadata?.name).toBe('my-mcp');
    expect(result.metadata?.annotations).toEqual({ 'openmcp.cloud/display-name': 'My Control Plane' });
    expect(stripEmptyAnnotations(result).metadata?.annotations).toEqual(result.metadata?.annotations);
  });

  it('keeps an empty display name for clearing on save but omits it from YAML previews', () => {
    const result = buildMcpV2GraphQLInput({ ...baseInput, displayName: '' });
    expect(result.metadata?.annotations).toEqual({ 'openmcp.cloud/display-name': '' });
    expect(stripEmptyAnnotations(result).metadata).not.toHaveProperty('annotations');
    expect(result.metadata?.annotations).toEqual({ 'openmcp.cloud/display-name': '' });
  });

  it('builds the correct apiVersion/kind/metadata', () => {
    const result = buildMcpV2GraphQLInput(baseInput);
    expect(result.apiVersion).toBe('core.open-control-plane.io/v2alpha1');
    expect(result.kind).toBe('ControlPlane');
    expect(result.metadata).toEqual({ name: 'my-mcp', namespace: 'project-x--ws-y' });
  });

  it('writes the namespace of a namespaced Role ref and never sets one on a ClusterRole ref', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      roleBindings: [
        {
          roleRefs: [
            { kind: 'ClusterRole', name: 'view', namespace: 'ignored' },
            { kind: 'Role', name: 'deployer', namespace: 'team-a' },
          ],
          subjects: [{ kind: 'User', name: 'alice' }],
        },
      ],
    });
    expect(result.spec?.iam?.oidc?.defaultProvider?.roleBindings?.[0]?.roleRefs).toEqual([
      { kind: 'ClusterRole', name: 'view' },
      { kind: 'Role', name: 'deployer', namespace: 'team-a' },
    ]);
  });

  it('builds defaultProvider roleBindings with subject names trimmed and no apiGroup set', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      roleBindings: [
        {
          roleRefs: [{ kind: 'ClusterRole', name: 'cluster-admin' }],
          subjects: [{ kind: 'User', name: '  alice  ' }],
        },
      ],
    });
    expect(result.spec?.iam?.oidc?.defaultProvider?.roleBindings).toEqual([
      {
        roleRefs: [{ kind: 'ClusterRole', name: 'cluster-admin' }],
        subjects: [{ kind: 'User', name: 'alice' }],
      },
    ]);
  });

  it('sends an empty defaultProvider roleBindings array when the default provider is disabled', () => {
    const result = buildMcpV2GraphQLInput({ ...baseInput, roleBindings: [] });
    expect(result.spec?.iam?.oidc?.defaultProvider?.roleBindings).toEqual([]);
  });

  it('builds extraProviders with full metadata and role bindings', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      extraProviders: [
        {
          name: 'custom',
          issuer: 'https://openmcp.accounts.ondemand.com',
          clientID: 'client-id-1',
          usernameClaim: 'email',
          groupsClaim: 'groups',
          roleBindings: [
            {
              roleRefs: [{ kind: 'ClusterRole', name: 'cluster-admin' }],
              subjects: [{ kind: 'User', name: 'bob' }],
            },
          ],
        },
      ],
    });
    expect(result.spec?.iam?.oidc?.extraProviders).toEqual([
      {
        name: 'custom',
        issuer: 'https://openmcp.accounts.ondemand.com',
        clientID: 'client-id-1',
        usernameClaim: 'email',
        usernamePrefix: undefined,
        groupsClaim: 'groups',
        groupsPrefix: undefined,
        extraScopes: undefined,
        roleBindings: [
          {
            roleRefs: [{ kind: 'ClusterRole', name: 'cluster-admin' }],
            subjects: [{ kind: 'User', name: 'bob' }],
          },
        ],
      },
    ]);
  });

  it('preserves an explicitly disabled prefix ("") distinctly from an unset one (undefined)', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      extraProviders: [
        {
          name: 'custom',
          issuer: 'https://example.com',
          clientID: 'client-id-1',
          usernamePrefix: '',
          roleBindings: [],
        },
      ],
    });
    expect(result.spec?.iam?.oidc?.extraProviders?.[0]?.usernamePrefix).toBe('');
  });

  it('preserves an explicit custom prefix verbatim', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      extraProviders: [
        {
          name: 'custom',
          issuer: 'https://example.com',
          clientID: 'client-id-1',
          groupsPrefix: 'other-',
          roleBindings: [],
        },
      ],
    });
    expect(result.spec?.iam?.oidc?.extraProviders?.[0]?.groupsPrefix).toBe('other-');
  });

  it('omits extraScopes when empty', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      extraProviders: [
        { name: 'custom', issuer: 'https://example.com', clientID: 'client-id-1', extraScopes: [], roleBindings: [] },
      ],
    });
    expect(result.spec?.iam?.oidc?.extraProviders?.[0]?.extraScopes).toBeUndefined();
  });

  it('includes extraScopes when present', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      extraProviders: [
        {
          name: 'custom',
          issuer: 'https://example.com',
          clientID: 'client-id-1',
          extraScopes: ['profile', 'email'],
          roleBindings: [],
        },
      ],
    });
    expect(result.spec?.iam?.oidc?.extraProviders?.[0]?.extraScopes).toEqual(['profile', 'email']);
  });

  it('omits the annotations key entirely when no support field is set', () => {
    const result = buildMcpV2GraphQLInput(baseInput);
    expect(result.metadata).not.toHaveProperty('annotations');
  });

  it('writes only the non-empty support fields as meta.orchestrate.cloud.sap annotations', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      supportLandscape: 'production',
      supportServiceIds: 'ID-1, ID-2',
      supportSecurityContacts: '',
      supportOpsContacts: 'mail:ops@example.com',
    });
    expect(result.metadata?.annotations).toEqual({
      'meta.orchestrate.cloud.sap/landscape': 'production',
      'meta.orchestrate.cloud.sap/service-ids': 'ID-1, ID-2',
      'meta.orchestrate.cloud.sap/ops-contacts': 'mail:ops@example.com',
    });
  });

  it('writes the landscape annotation as empty string when Purpose is set to Not Selected', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      supportLandscape: '',
    });
    expect(result.metadata?.annotations).toEqual({
      'meta.orchestrate.cloud.sap/landscape': '',
    });
  });

  it('writes the static egress IP enable annotation when opted in', () => {
    const result = buildMcpV2GraphQLInput({ ...baseInput, staticEgressIp: true });
    expect(result.metadata?.annotations).toEqual({
      'egress-ip.platform.open-control-plane.io/enabled': 'true',
    });
  });

  it('omits the static egress IP annotation when not opted in', () => {
    const result = buildMcpV2GraphQLInput({ ...baseInput, staticEgressIp: false });
    expect(result.metadata).not.toHaveProperty('annotations');
  });

  it('omits the labels key entirely when no charging target is set', () => {
    const result = buildMcpV2GraphQLInput(baseInput);
    expect(result.metadata).not.toHaveProperty('labels');
  });

  it('writes charging target and charging target type as labels', () => {
    const result = buildMcpV2GraphQLInput({
      ...baseInput,
      chargingTarget: 'global-account-id',
      chargingTargetType: 'btp',
    });
    expect(result.metadata?.labels).toEqual({
      'openmcp.cloud.sap/charging-target': 'global-account-id',
      'openmcp.cloud.sap/charging-target-type': 'btp',
    });
  });

  it('keeps empty charging target labels for clearing on save but omits them from YAML previews', () => {
    const result = buildMcpV2GraphQLInput({ ...baseInput, chargingTarget: '', chargingTargetType: '' });
    expect(result.metadata?.labels).toEqual({
      'openmcp.cloud.sap/charging-target': '',
      'openmcp.cloud.sap/charging-target-type': '',
    });
    expect(stripEmptyAnnotations(result).metadata).not.toHaveProperty('labels');
    expect(result.metadata?.labels).toEqual({
      'openmcp.cloud.sap/charging-target': '',
      'openmcp.cloud.sap/charging-target-type': '',
    });
  });
});
