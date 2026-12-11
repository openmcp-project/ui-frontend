export type McpContext =
  { kind: 'system' } | { kind: 'custom'; namespace: string; mcpName: string; idpName: string; version: 'v1' | 'v2' };

export interface OidcConfiguration {
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  clientId: string;
  redirectUri: string;
  scopes: string;
  mcpContext?: McpContext;
}

export function sameMcpContext(left: McpContext | undefined, right: McpContext): boolean {
  if (left?.kind === 'system' && right.kind === 'system') return true;
  return (
    left?.kind === 'custom' &&
    right.kind === 'custom' &&
    left.namespace === right.namespace &&
    left.mcpName === right.mcpName &&
    left.idpName === right.idpName &&
    left.version === right.version
  );
}

export function isMcpCredentialContext(value: unknown): value is OidcConfiguration & { mcpContext: McpContext } {
  if (typeof value !== 'object' || value === null) return false;
  const context = value as Partial<OidcConfiguration>;
  const fields = value as Record<string, unknown>;
  return (
    ['issuer', 'authorizationEndpoint', 'tokenEndpoint', 'clientId', 'redirectUri', 'scopes'].every(
      (key) => typeof fields[key] === 'string' && Boolean(fields[key]),
    ) &&
    (context.mcpContext?.kind === 'system' ||
      (context.mcpContext?.kind === 'custom' &&
        typeof context.mcpContext.namespace === 'string' &&
        Boolean(context.mcpContext.namespace) &&
        typeof context.mcpContext.mcpName === 'string' &&
        Boolean(context.mcpContext.mcpName) &&
        typeof context.mcpContext.idpName === 'string' &&
        Boolean(context.mcpContext.idpName) &&
        ['v1', 'v2'].includes(context.mcpContext.version)))
  );
}
