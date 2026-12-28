import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { APIError } from '../../../lib/api/error';
import { fetchApiServerJson } from '../../../lib/api/fetch';
import '../../../utils/i18n/i18n';
import { AUDIT_LOG_SETUP_LABEL, auditLogListPath, buildAuditLog } from './auditLog';
import { DEFAULT_AUDIT_POLICY } from './defaultAuditPolicy';
import { useSetupAuditLog } from './useSetupAuditLog';

const validAuditLogInput = {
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

vi.mock('../../../lib/api/fetch');
const { show } = vi.hoisted(() => ({ show: vi.fn() }));
vi.mock('../../../context/ToastContext', () => ({ useToast: () => ({ show }) }));

describe('useSetupAuditLog', () => {
  const namespace = 'project-test--ws-default';
  const core = `/api/v1/namespaces/${namespace}`;
  const fetchMock = vi.mocked(fetchApiServerJson);

  beforeEach(() => {
    vi.resetAllMocks();
    fetchMock.mockImplementation(async (_path, _config, _jq, method = 'GET') => {
      if (method === 'GET') throw new APIError('Not found', 404);
      return {};
    });
  });

  it('preflights dependencies, then creates Secret, policy, and BTPAuditLog in that order on the onboarding cluster', async () => {
    const { result } = renderHook(() => useSetupAuditLog());
    await act(() => result.current.setup(validAuditLogInput, 'my-cp', namespace));
    const calls = fetchMock.mock.calls;
    expect(calls.map(([path]) => path)).toEqual([
      `${core}/secrets/audit-credentials`,
      `${core}/configmaps/audit-policy`,
      `${core}/secrets`,
      `${core}/configmaps`,
      auditLogListPath(namespace),
    ]);
    expect(calls.every(([, config]) => config.mcpConfig === undefined)).toBe(true);
    expect(calls[0][2]).toBe('{metadata: .metadata}');
    expect(JSON.parse(calls[2][4] as string).stringData).toEqual({
      user: validAuditLogInput.user,
      password: validAuditLogInput.password,
    });
    expect(JSON.parse(calls[3][4] as string).data.policy).toBe(DEFAULT_AUDIT_POLICY);
    expect(JSON.parse(calls[4][4] as string)).toEqual(buildAuditLog(validAuditLogInput, 'my-cp', namespace));
    expect(show).toHaveBeenCalledOnce();
    expect(result.current.isLoading).toBe(false);
  });

  it('reuses shared dependencies without modifying them and patches only the existing BTPAuditLog', async () => {
    fetchMock
      .mockResolvedValueOnce({ metadata: { name: 'audit-credentials' } })
      .mockResolvedValueOnce({ metadata: { name: 'audit-policy' }, data: { policy: DEFAULT_AUDIT_POLICY } });
    const input = { ...validAuditLogInput, createCredentials: false, createPolicy: false, user: '', password: '' };
    const existing = buildAuditLog(input, 'my-cp', namespace);
    const { result } = renderHook(() => useSetupAuditLog());
    await act(() => result.current.setup(input, 'my-cp', namespace, existing));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][0]).toBe(`${auditLogListPath(namespace)}/my-cp`);
    expect(fetchMock.mock.calls[2][3]).toBe('PATCH');
  });

  it('rejects a name collision rather than overwriting another Secret', async () => {
    fetchMock.mockResolvedValueOnce({ metadata: { name: 'audit-credentials' } });
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(result.current.setup(validAuditLogInput, 'my-cp', namespace)).rejects.toThrow('already exists');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(show).toHaveBeenCalledOnce();
  });

  it('does not create credentials if the policy name collides', async () => {
    fetchMock
      .mockRejectedValueOnce(new APIError('Not found', 404))
      .mockResolvedValueOnce({ metadata: { name: 'audit-policy' } });
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(result.current.setup(validAuditLogInput, 'my-cp', namespace)).rejects.toThrow('already exists');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('treats forbidden existence checks as errors, not missing resources', async () => {
    fetchMock.mockRejectedValueOnce(new APIError('Forbidden', 403));
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(result.current.setup(validAuditLogInput, 'my-cp', namespace)).rejects.toThrow('HTTP 403');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('requires existing references to be present', async () => {
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(
        result.current.setup({ ...validAuditLogInput, createCredentials: false }, 'my-cp', namespace),
      ).rejects.toThrow('does not exist');
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('validates the data.policy key of a reused ConfigMap before writing anything', async () => {
    fetchMock
      .mockRejectedValueOnce(new APIError('Not found', 404))
      .mockResolvedValueOnce({ metadata: { name: 'audit-policy' }, data: { policy: 'invalid' } });
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(
        result.current.setup({ ...validAuditLogInput, createPolicy: false }, 'my-cp', namespace),
      ).rejects.toThrow('valid audit.k8s.io');
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('redacts server errors that echo submitted credentials and rethrows a safe error', async () => {
    const error = new APIError(`Rejected ${validAuditLogInput.password}`, 422);
    error.info = { message: validAuditLogInput.password };
    fetchMock
      .mockRejectedValueOnce(new APIError('Not found', 404))
      .mockRejectedValueOnce(new APIError('Not found', 404))
      .mockRejectedValueOnce(error);
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(result.current.setup(validAuditLogInput, 'my-cp', namespace)).rejects.toThrow('HTTP 422');
    });
    expect(JSON.stringify(show.mock.calls)).not.toContain(validAuditLogInput.password);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.current.isLoading).toBe(false);
  });

  it('retries after partial failure without deleting resources or overwriting shared resources', async () => {
    let secret: object | undefined;
    fetchMock.mockImplementation(async (path, _config, _jq, method = 'GET', body) => {
      if (path === `${core}/secrets/audit-credentials` && method === 'GET' && secret) return secret;
      if (method === 'GET') throw new APIError('Not found', 404);
      if (path === `${core}/secrets`) {
        secret = JSON.parse(body as string);
        return secret;
      }
      if (path === `${core}/configmaps` && fetchMock.mock.calls.length < 6) throw new APIError('Unavailable', 503);
      return {};
    });
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(result.current.setup(validAuditLogInput, 'my-cp', namespace)).rejects.toThrow('ConfigMap');
    });
    await act(() => result.current.setup(validAuditLogInput, 'my-cp', namespace));
    expect(
      fetchMock.mock.calls.some(
        ([path, , , method]) => path === `${core}/secrets/audit-credentials` && method === 'PATCH',
      ),
    ).toBe(true);
    expect(fetchMock.mock.calls.some(([, , , method]) => method === 'DELETE')).toBe(false);
    expect(JSON.parse(fetchMock.mock.calls[2][4] as string).metadata.labels[AUDIT_LOG_SETUP_LABEL]).toBeTruthy();
  });

  it('rejects concurrent submissions rather than reporting success before the first save finishes', async () => {
    let rejectFetch: (error: Error) => void = () => undefined;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectFetch = reject;
        }),
    );
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      const first = result.current.setup(validAuditLogInput, 'my-cp', namespace);
      await expect(result.current.setup(validAuditLogInput, 'my-cp', namespace)).rejects.toThrow('Saving');
      rejectFetch(new APIError('Unavailable', 503));
      await expect(first).rejects.toThrow('HTTP 503');
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('does not expose unexpected error messages containing credentials', async () => {
    fetchMock.mockRejectedValueOnce(new Error(validAuditLogInput.password));
    const { result } = renderHook(() => useSetupAuditLog());
    await act(async () => {
      await expect(result.current.setup(validAuditLogInput, 'my-cp', namespace)).rejects.toThrow(
        'Could not reach the server',
      );
    });
    expect(JSON.stringify(show.mock.calls)).not.toContain(validAuditLogInput.password);
  });
});
