import { AuthFlow, STORAGE_KEY_AUTH_FLOW } from './AuthCallbackHandler';
import { getRedirectSuffix } from './getRedirectSuffix';

export interface McpLoginContext {
  namespace: string;
  mcp: string;
  idp: string;
  version?: string;
}

export function redirectToLogin(flow: AuthFlow, mcpContext?: McpLoginContext): void {
  sessionStorage.setItem(STORAGE_KEY_AUTH_FLOW, flow);

  let additionalQuery = '';
  if (flow === 'mcp' && mcpContext) {
    const { namespace, mcp, idp, version } = mcpContext;
    const queryParams = new URLSearchParams({ namespace, mcp, idp });
    if (version) {
      queryParams.set('version', version);
    }
    additionalQuery = `&${queryParams}`;
  }

  window.location.replace(
    `/api/auth/${flow}/login?redirectTo=${encodeURIComponent(getRedirectSuffix())}${additionalQuery}`,
  );
}
