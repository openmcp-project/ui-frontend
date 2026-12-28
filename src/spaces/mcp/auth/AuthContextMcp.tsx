import { createContext, useState, useEffect, ReactNode, use, useCallback } from 'react';
import * as Sentry from '@sentry/react';
import { MeResponseSchema } from './auth.schemas';
import { redirectToLogin } from '../../../common/auth/redirectToLogin';
import { useParams, useSearchParams } from 'react-router-dom';
import { registerRefreshFn, refreshToken, type McpTokenRefreshResult } from './tokenRefresh';
import { refreshToken as refreshOnboardingToken } from '../../onboarding/auth/tokenRefresh';

interface AuthContextMcpType {
  isPending: boolean;
  isAuthenticated: boolean;
  error: Error | null;
  login: () => void;
}

const AuthContextMcp = createContext<AuthContextMcpType | null>(null);

const REFRESH_BUFFER_MS = 55 * 1000; // 55 seconds buffer before token expiry to trigger refresh

async function isConfigurationUnauthorized(response: Response): Promise<boolean> {
  if (response.status !== 401) return false;
  const body = await response
    .clone()
    .json()
    .catch(() => null);
  return body?.code === 'mcp_configuration_unauthorized';
}

export function AuthProviderMcp({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isPending, setIsPending] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [tokenExpiry, setTokenExpiry] = useState<number | null>(null);

  const { projectName, workspaceName, controlPlaneName } = useParams();
  const [searchParams] = useSearchParams();
  const idpName = searchParams.get('idp');
  const version = searchParams.get('version');
  const namespace = `project-${projectName}--ws-${workspaceName}`;

  const refreshAuthStatus = useCallback(
    async (isBackground: boolean) => {
      // Only show loading spinner for user-initiated auth checks, not background token refreshes
      if (!isBackground) {
        setIsPending(true);
      }
      setError(null);

      const queryParams = new URLSearchParams();
      if (projectName && workspaceName && controlPlaneName && idpName) {
        // Custom identity provider
        queryParams.set('namespace', namespace);
        queryParams.set('mcp', controlPlaneName);
        queryParams.set('idp', idpName);
        if (version) {
          queryParams.set('version', version);
        }
      }
      const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';

      try {
        const response = await fetch(`/api/auth/mcp/me${queryString}`, {
          method: 'GET',
        });
        if (!response.ok) {
          let errorBody;
          try {
            errorBody = await response.json();
          } catch (_error) {
            /* safe to ignore */
          }
          throw new Error(errorBody?.message || `MCP authentication check failed with status: ${response.status}`);
        }

        const body = await response.json();
        const validationResult = MeResponseSchema.safeParse(body);
        if (!validationResult.success) {
          throw new Error(`MCP auth API response validation failed: ${validationResult.error}`);
        }

        const { isAuthenticated: apiIsAuthenticated, tokenExpiresAt: apiTokenExpiresAt } = validationResult.data;
        setIsAuthenticated(apiIsAuthenticated);

        const validTokenExpiry = apiTokenExpiresAt && apiTokenExpiresAt > Date.now() ? apiTokenExpiresAt : null;
        setTokenExpiry(validTokenExpiry);
      } catch (err) {
        Sentry.captureException(err, {
          extra: {
            context: 'AuthContextMcp',
            path: '/api/auth/mcp/me',
            method: 'GET',
          },
        });
        setError(err instanceof Error ? err : new Error('MCP authentication error.'));
        setIsAuthenticated(false);
        setTokenExpiry(null);
      } finally {
        setIsPending(false);
      }
    },
    [projectName, workspaceName, controlPlaneName, idpName, version, namespace],
  );

  // Check the authentication status when the component mounts
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshAuthStatus(false);
  }, [refreshAuthStatus]);

  const ensureFreshToken = useCallback(
    async (force = false): Promise<McpTokenRefreshResult> => {
      if (!force && (!tokenExpiry || tokenExpiry - Date.now() >= REFRESH_BUFFER_MS)) {
        return true; // Token still valid
      }

      const queryParams = new URLSearchParams();
      if (projectName && workspaceName && controlPlaneName && idpName) {
        // Custom identity provider
        queryParams.set('namespace', namespace);
        queryParams.set('mcp', controlPlaneName);
        queryParams.set('idp', idpName);
        if (version) {
          queryParams.set('version', version);
        }
      }
      const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';

      try {
        let response = await fetch(`/api/auth/mcp/refresh${queryString}`, { method: 'POST' });
        if (await isConfigurationUnauthorized(response)) {
          if (!(await refreshOnboardingToken(true))) return 'onboarding';
          response = await fetch(`/api/auth/mcp/refresh${queryString}`, { method: 'POST' });
          if (await isConfigurationUnauthorized(response)) return 'onboarding';
        }
        if (response.ok) {
          await refreshAuthStatus(true);
          return true;
        }

        if (response.status === 401) {
          setIsAuthenticated(false);
          setTokenExpiry(null);
        }

        return false;
      } catch (error) {
        Sentry.addBreadcrumb({
          category: 'auth',
          message: 'Background token refresh failed',
          level: 'warning',
          ...(error instanceof Error && { data: { error: error.message } }),
        });
        return false;
      }
    },
    [tokenExpiry, refreshAuthStatus, projectName, workspaceName, controlPlaneName, idpName, version, namespace],
  );

  // Register with tokenRefresh module to ensure only one refresh runs at a time across the app
  useEffect(() => {
    registerRefreshFn(ensureFreshToken);
  }, [ensureFreshToken]);

  // Effect to manage the refresh timer
  useEffect(() => {
    if (!tokenExpiry || !isAuthenticated) return;

    // Refresh before actual expiry to account for clock skew and network delays
    const now = Date.now();
    const delay = tokenExpiry - now - REFRESH_BUFFER_MS;

    if (delay <= 0) {
      void refreshToken();
      return;
    }

    const timerId = setTimeout(refreshToken, delay);

    return () => clearTimeout(timerId);
  }, [tokenExpiry, isAuthenticated]);

  const login = () => {
    redirectToLogin(
      'mcp',
      projectName && workspaceName && controlPlaneName && idpName
        ? { namespace, mcp: controlPlaneName, idp: idpName, version: version ?? undefined }
        : undefined,
    );
  };

  return <AuthContextMcp value={{ isPending, isAuthenticated, error, login }}>{children}</AuthContextMcp>;
}

export const useAuthMcp = () => {
  const context = use(AuthContextMcp);
  if (!context) {
    throw new Error('useAuthMcp must be used within an AuthProviderMcp.');
  }
  return context;
};
