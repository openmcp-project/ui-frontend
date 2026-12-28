import { createTokenRefreshCoordinator } from '../../../common/auth/createTokenRefreshCoordinator';

export type McpTokenRefreshResult = boolean | 'onboarding';

export const { registerRefreshFn, refreshToken, useIsRefreshInProgress } =
  createTokenRefreshCoordinator<McpTokenRefreshResult>('token-refresh-mcp', true);
