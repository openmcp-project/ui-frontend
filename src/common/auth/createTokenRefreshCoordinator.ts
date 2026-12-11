/**
 * Factory for creating token refresh coordinators.
 *
 * Each coordinator ensures that:
 * - Only one refresh happens at a time, even across browser tabs (via Web Locks API)
 * - Callers can pause their requests while a refresh is in progress
 *
 * How it works:
 * - AuthContext registers the refresh logic via registerRefreshFn()
 * - Callers await refreshToken() before requests, which runs the registered logic if needed
 * - SWR uses useIsRefreshInProgress() to pause automatic refetches (re-renders when state changes)
 */

import { useSyncExternalStore } from 'react';

interface TokenRefreshCoordinator<Result> {
  registerRefreshFn: (fn: (force?: boolean) => Promise<Result>) => void;
  refreshToken: (force?: boolean) => Promise<Result>;
  useIsRefreshInProgress: () => boolean;
}

export function createTokenRefreshCoordinator(lockName: string): TokenRefreshCoordinator<boolean>;
export function createTokenRefreshCoordinator<Result>(
  lockName: string,
  noRefreshResult: Result,
): TokenRefreshCoordinator<Result>;
export function createTokenRefreshCoordinator<Result>(
  lockName: string,
  noRefreshResult: Result = true as Result,
): TokenRefreshCoordinator<Result> {
  let isRefreshInProgress = false;
  let pendingRefresh: Promise<Result> | null = null;
  let registeredRefreshFn: ((force?: boolean) => Promise<Result>) | null = null;

  const listeners = new Set<() => void>();

  function notifyListeners() {
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  async function performRefresh(force: boolean): Promise<Result> {
    if (!registeredRefreshFn) return noRefreshResult;

    isRefreshInProgress = true;
    notifyListeners();

    try {
      return await registeredRefreshFn(force);
    } finally {
      isRefreshInProgress = false;
      notifyListeners();
    }
  }

  async function acquireLockAndRefresh(force: boolean): Promise<Result> {
    if (!registeredRefreshFn) return noRefreshResult;

    // Fallback for browsers without Web Locks API
    if (!navigator.locks) {
      return performRefresh(force);
    }

    return await navigator.locks.request(lockName, () => performRefresh(force));
  }

  function registerRefreshFn(fn: (force?: boolean) => Promise<Result>): void {
    registeredRefreshFn = fn;
  }

  async function refreshToken(force = false): Promise<Result> {
    if (!registeredRefreshFn) return noRefreshResult;

    if (!pendingRefresh) {
      pendingRefresh = acquireLockAndRefresh(force).finally(() => {
        pendingRefresh = null;
      });
    }

    return pendingRefresh;
  }

  function useIsRefreshInProgress(): boolean {
    return useSyncExternalStore(subscribe, () => isRefreshInProgress);
  }

  return { registerRefreshFn, refreshToken, useIsRefreshInProgress };
}
