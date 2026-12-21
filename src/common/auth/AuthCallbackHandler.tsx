import { BusyIndicator } from '../../components/Ui/BusyIndicator';
import { ReactNode, useEffect } from 'react';

const REDIRECT_TARGETS = {
  onboarding: '/api/auth/onboarding/callback',
  mcp: '/api/auth/mcp/callback',
} as const;

export type AuthFlow = keyof typeof REDIRECT_TARGETS;

function isAuthFlow(value: unknown): value is AuthFlow {
  if (typeof value !== 'string') {
    return false;
  }
  return Object.keys(REDIRECT_TARGETS).includes(value);
}

export const STORAGE_KEY_AUTH_FLOW = 'auth:post-callback-flow';

function useAuthCallback() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const error = params.get('error');
  const state = params.get('state');
  const iss = params.get('iss');

  const potentialAuthFlow = sessionStorage.getItem(STORAGE_KEY_AUTH_FLOW);
  const authFlow = isAuthFlow(potentialAuthFlow) ? potentialAuthFlow : null;

  const isCallbackInProgress = !!((code || error) && state && authFlow);

  useEffect(() => {
    if (!isCallbackInProgress || !authFlow || !state) {
      return;
    }

    const redirectTarget = REDIRECT_TARGETS[authFlow];

    const forwardUrl = new URL(redirectTarget, window.location.origin);
    if (code) {
      forwardUrl.searchParams.append('code', code);
    }
    if (error) {
      forwardUrl.searchParams.append('error', error);
    }
    forwardUrl.searchParams.append('state', state);

    if (iss) {
      forwardUrl.searchParams.append('iss', iss);
    }

    sessionStorage.removeItem(STORAGE_KEY_AUTH_FLOW);
    window.location.replace(forwardUrl.toString());
  }, [isCallbackInProgress, authFlow, code, error, state, iss]);

  return {
    isLoading: isCallbackInProgress,
  };
}

export interface AuthCallbackHandlerProps {
  children?: ReactNode;
}

/** Forwards identity-provider responses to the BFF callback selected by the stored auth flow. */
export function AuthCallbackHandler({ children }: AuthCallbackHandlerProps) {
  const { isLoading } = useAuthCallback();

  // The component remains clean and focused on rendering.
  return <>{isLoading ? <BusyIndicator active /> : children}</>;
}
