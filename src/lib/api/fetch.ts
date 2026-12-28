import { APIError } from './error';
import { ApiConfig } from './types/apiConfig';
import { redirectToLogin } from '../../common/auth/redirectToLogin';
import { refreshToken as refreshOnboardingToken } from '../../spaces/onboarding/auth/tokenRefresh';
import { refreshToken as refreshMcpToken } from '../../spaces/mcp/auth/tokenRefresh';

const useCrateClusterHeader = 'X-use-crate';
const projectNameHeader = 'X-project';
const workspaceNameHeader = 'X-workspace';
const mcpNameHeader = 'X-mcp';
const mcpVersionHeader = 'X-mcp-version';
const mcpIdpHeader = 'X-mcp-idp';
const jqHeader = 'X-jq';
const contentTypeHeader = 'Content-Type';

async function refreshApiSession(isMcpRequest: boolean, force = false): Promise<'onboarding' | 'mcp' | null> {
  if (!(await refreshOnboardingToken(force))) return 'onboarding';
  if (!isMcpRequest) return null;
  const result = await refreshMcpToken(force);
  return result === true ? null : result === 'onboarding' ? 'onboarding' : 'mcp';
}

function sessionExpired(flow: 'onboarding' | 'mcp', config: ApiConfig): never {
  const mcp = config.mcpConfig;
  redirectToLogin(
    flow,
    mcp?.idp
      ? {
          namespace: `project-${mcp.projectName}--ws-${mcp.workspaceName}`,
          mcp: mcp.controlPlaneName,
          idp: mcp.idp,
          version: mcp.isV2 ? 'v2' : undefined,
        }
      : undefined,
  );
  throw new APIError('Session expired', 401);
}

/**
 * Attempts to parse the response body as JSON. If parsing fails, returns the raw text.
 *
 * @param {Response} res - The fetch Response object.
 * @returns {Promise<unknown>} The parsed JSON object or the raw text if parsing fails.
 */
export const parseJsonOrText = async (res: Response): Promise<unknown> => {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/**
 * Wrapper around fetch that adds the necessary headers for the Crate API or the MCP API server.
 * Handles authentication, content type, and custom headers for backend routing.
 * Redirects to login if the response is unauthorized (401).
 *
 * @param {string} path - The API endpoint path (appended to `/api/onboarding`).
 * @param {ApiConfig} config - The API configuration, including authentication and MCP/Crate context.
 * @param {string} [jq] - Optional jq transformation string for the proxy server.
 * @param {string} [httpMethod='GET'] - The HTTP method to use (GET, POST, PATCH, etc.).
 * @param {BodyInit} [body] - The request body, if applicable.
 * @param {string} [contentType] - Optional explicit Content-Type; overrides the method-based default (e.g. `application/apply-patch+yaml` for server-side apply).
 * @returns {Promise<Response>} The fetch Response object.
 * @throws {APIError} Throws an APIError if the response is not ok.
 */
export const fetchApiServer = async (
  path: string,
  config: ApiConfig,
  jq?: string,
  httpMethod: string = 'GET',
  body?: BodyInit,
  contentType?: string,
): Promise<Response> => {
  const isMcpRequest = config.mcpConfig !== undefined;
  const requiredLogin = await refreshApiSession(isMcpRequest);
  if (requiredLogin) sessionExpired(requiredLogin, config);

  // The default headers used for the fetch request.
  // The Authorization header is required for both the Crate API and the MCP API and the correct token is passed in the config object that is consumed outside this function from the context that has handled the OIDC flow to get a token.
  const headers: { [key: string]: string } = {};
  if (contentType) {
    headers[contentTypeHeader] = contentType;
  } else if (httpMethod !== 'PATCH') {
    headers[contentTypeHeader] = 'application/json';
  } else {
    headers[contentTypeHeader] = 'application/merge-patch+json';
  }

  // Set the jq header to do a jq transformation on the proxy server.
  if (jq) headers[jqHeader] = jq;

  // If the config object has a mcpConfig, it is assumed that the request is for the MCP API server and the necessary headers are set for the backend to get the OIDC kubeconfig without exposing it to the frontend,
  // otherwise, the useCrateClusterHeader is set to true to indicate that the request is for the Crate.
  if (config.mcpConfig !== undefined) {
    headers[projectNameHeader] = config.mcpConfig.projectName;
    headers[workspaceNameHeader] = config.mcpConfig.workspaceName;
    headers[mcpNameHeader] = config.mcpConfig.controlPlaneName;
    if (config.mcpConfig.isV2) {
      headers[mcpVersionHeader] = 'v2';
    }
    if (config.mcpConfig.idp) {
      headers[mcpIdpHeader] = config.mcpConfig.idp;
    }
  } else {
    headers[useCrateClusterHeader] = 'true';
  }

  let res = await fetch(`/api/onboarding${path}`, {
    headers,
    method: httpMethod,
    body,
  });

  // The client thought the token was valid but the server rejected it (clock
  // skew, backgrounded tab, revoked session). Force a refresh and retry once
  // before giving up and redirecting to sign-in.
  if (res.status === 401) {
    const requiredLogin = await refreshApiSession(isMcpRequest, true);
    if (requiredLogin) sessionExpired(requiredLogin, config);
    res = await fetch(`/api/onboarding${path}`, {
      headers,
      method: httpMethod,
      body,
    });

    if (res.status === 401) {
      sessionExpired(isMcpRequest ? 'mcp' : 'onboarding', config);
    }
  }

  if (!res.ok) {
    const error = new APIError('An error occurred while fetching the data.', res.status);
    error.info = await parseJsonOrText(res);

    throw error;
  }

  return res;
};

/**
 * Calls fetchApiServer and parses the response as JSON.
 *
 * @template T
 * @param {string} path - The API endpoint path (appended to `/api/onboarding`).
 * @param {ApiConfig} config - The API configuration, including authentication and MCP/Crate context.
 * @param {string} [jq] - Optional jq transformation string for the proxy server.
 * @param {string} [httpMethod='GET'] - The HTTP method to use (GET, POST, PATCH, etc.).
 * @param {BodyInit} [body] - The request body, if applicable.
 * @param {string} [contentType] - Optional explicit Content-Type; overrides the method-based default.
 * @returns {Promise<T>} The parsed JSON response.
 * @throws {APIError} Throws an APIError if the response is not ok.
 */
export const fetchApiServerJson = async <T>(
  path: string,
  config: ApiConfig,
  jq?: string,
  httpMethod: string = 'GET',
  body?: BodyInit,
  contentType?: string,
): Promise<T> => {
  const res = await fetchApiServer(path, config, jq, httpMethod, body, contentType);

  return await res.json();
};
