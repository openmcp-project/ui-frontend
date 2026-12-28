import { CoreOpenControlPlaneIoV2alpha1ControlPlane_Input as ManagedControlPlaneV2Input } from '../../../types/__generated__/graphql/graphql.ts';
import {
  CHARGING_TARGET_LABEL,
  CHARGING_TARGET_TYPE_LABEL,
  DISPLAY_NAME_ANNOTATION,
  EGRESS_IP_ENABLED_ANNOTATION,
  SUPPORT_LANDSCAPE_ANNOTATION,
  SUPPORT_OPS_CONTACTS_ANNOTATION,
  SUPPORT_SECURITY_CONTACTS_ANNOTATION,
  SUPPORT_SERVICE_IDS_ANNOTATION,
} from '../../../lib/api/types/shared/keyNames.ts';
import { McpV2Input } from '../../mcp/schemas/mcpV2Input.schema.ts';

function toRoleBindingsInput(roleBindings: McpV2Input['roleBindings']) {
  return roleBindings.map((rb) => ({
    roleRefs: rb.roleRefs.map((ref) => ({
      kind: ref.kind,
      name: ref.name,
      // Only valid (and required) for namespaced Roles — the CRD rejects it on ClusterRoles.
      ...(ref.kind === 'Role' && ref.namespace ? { namespace: ref.namespace } : {}),
    })),
    subjects: rb.subjects.map((s) => ({
      kind: s.kind,
      name: s.name.trim(),
    })),
  }));
}

function buildLabels(input: McpV2Input): Record<string, string> | undefined {
  const labels: Record<string, string> = {};
  // Preserve explicit empty strings so editing can clear existing charging target values.
  if (input.chargingTargetType !== undefined) labels[CHARGING_TARGET_TYPE_LABEL] = input.chargingTargetType;
  if (input.chargingTarget !== undefined) labels[CHARGING_TARGET_LABEL] = input.chargingTarget;
  return Object.keys(labels).length ? labels : undefined;
}

// The landscape annotation is always written (even as '') so that selecting "Not Selected"
// explicitly clears any existing value. Other support annotations are omitted when empty so the
// gateway leaves any existing (e.g. server-managed) values untouched.
function buildAnnotations(input: McpV2Input): Record<string, string> | undefined {
  const annotations: Record<string, string> = {};
  // Preserve an explicit empty string so editing can clear an existing display name.
  if (input.displayName !== undefined) annotations[DISPLAY_NAME_ANNOTATION] = input.displayName;
  if (input.supportLandscape !== undefined) annotations[SUPPORT_LANDSCAPE_ANNOTATION] = input.supportLandscape;
  if (input.supportServiceIds) annotations[SUPPORT_SERVICE_IDS_ANNOTATION] = input.supportServiceIds;
  if (input.supportSecurityContacts) annotations[SUPPORT_SECURITY_CONTACTS_ANNOTATION] = input.supportSecurityContacts;
  if (input.supportOpsContacts) annotations[SUPPORT_OPS_CONTACTS_ANNOTATION] = input.supportOpsContacts;
  // Only ever written as "true": removing it from a running ControlPlane has no effect, the IP is
  // released on deletion only.
  if (input.staticEgressIp) annotations[EGRESS_IP_ENABLED_ANNOTATION] = 'true';
  return Object.keys(annotations).length ? annotations : undefined;
}

export function buildMcpV2GraphQLInput(input: McpV2Input): ManagedControlPlaneV2Input {
  const annotations = buildAnnotations(input);
  const labels = buildLabels(input);
  return {
    apiVersion: 'core.open-control-plane.io/v2alpha1',
    kind: 'ControlPlane',
    metadata: {
      name: input.name,
      namespace: input.namespace,
      ...(annotations ? { annotations } : {}),
      ...(labels ? { labels } : {}),
    },
    spec: {
      iam: {
        oidc: {
          defaultProvider: {
            roleBindings: toRoleBindingsInput(input.roleBindings),
          },
          extraProviders: input.extraProviders.map((p) => ({
            name: p.name,
            issuer: p.issuer,
            clientID: p.clientID,
            usernameClaim: p.usernameClaim || undefined,
            // '' vs undefined must be preserved distinctly — do NOT normalize '' via `||` here.
            usernamePrefix: p.usernamePrefix,
            groupsClaim: p.groupsClaim || undefined,
            groupsPrefix: p.groupsPrefix,
            extraScopes: p.extraScopes?.length ? p.extraScopes : undefined,
            roleBindings: toRoleBindingsInput(p.roleBindings),
          })),
        },
      },
    },
  };
}

/** Strips empty-string annotation and label values from a built input before YAML display.
 * Use only for diff/preview — the submission path must keep empty strings to clear server values. */
export function stripEmptyAnnotations(input: ManagedControlPlaneV2Input): ManagedControlPlaneV2Input {
  const annotations = input.metadata?.annotations;
  const labelsRaw = input.metadata?.labels;

  const keptAnnotations = annotations
    ? Object.fromEntries(Object.entries(annotations as Record<string, string>).filter(([, v]) => v !== ''))
    : null;
  const keptLabels = labelsRaw
    ? Object.fromEntries(Object.entries(labelsRaw as Record<string, string>).filter(([, v]) => v !== ''))
    : null;

  const { annotations: _a, labels: _l, ...metaRest } = input.metadata as Record<string, unknown>;
  return {
    ...input,
    metadata: {
      ...metaRest,
      ...(keptAnnotations && Object.keys(keptAnnotations).length ? { annotations: keptAnnotations } : {}),
      ...(keptLabels && Object.keys(keptLabels).length ? { labels: keptLabels } : {}),
    } as typeof input.metadata,
  };
}
