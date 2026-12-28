import { http, HttpResponse } from 'msw';
import { AUDIT_LOG_API_VERSION, type BTPAuditLog } from '../../spaces/controlPlaneV2/auditLog/auditLog';

type Dependency = {
  metadata: { name: string; namespace: string; labels?: Record<string, string> };
  data?: { policy: string };
};
const logs = new Map<string, BTPAuditLog>();
const dependencies = new Map<string, Dependency>();
const core = '/api/onboarding/api/v1/namespaces/:namespace/:plural';
const audit = `/api/onboarding/apis/${AUDIT_LOG_API_VERSION}/namespaces/:namespace/btpauditlogs`;

// Mock-only storage deliberately discards Secret values after receiving them.
export const auditLogHandlers = [
  http.get(audit, ({ params }) =>
    HttpResponse.json({ items: [...logs.values()].filter((item) => item.metadata.namespace === params.namespace) }),
  ),
  http.post(audit, async ({ request, params }) => {
    const object = (await request.json()) as BTPAuditLog;
    const key = `${params.namespace}/${object.metadata.name}`;
    if (logs.has(key)) return HttpResponse.json({ message: 'Already exists' }, { status: 409 });
    logs.set(key, object);
    return HttpResponse.json(object, { status: 201 });
  }),
  http.patch(`${audit}/:name`, async ({ request, params }) => {
    const object = (await request.json()) as BTPAuditLog;
    logs.set(`${params.namespace}/${params.name}`, object);
    return HttpResponse.json(object);
  }),
  http.get(`${core}/:name`, ({ params }) => {
    const object = dependencies.get(`${params.namespace}/${params.plural}/${params.name}`);
    return object ? HttpResponse.json(object) : HttpResponse.json({ message: 'Not found' }, { status: 404 });
  }),
  http.post(core, async ({ request, params }) => {
    const object = (await request.json()) as Dependency;
    const key = `${params.namespace}/${params.plural}/${object.metadata.name}`;
    if (dependencies.has(key)) return HttpResponse.json({ message: 'Already exists' }, { status: 409 });
    const safe = { metadata: object.metadata, ...(params.plural === 'configmaps' ? { data: object.data } : {}) };
    dependencies.set(key, safe);
    return HttpResponse.json(safe, { status: 201 });
  }),
  http.patch(`${core}/:name`, async ({ request, params }) => {
    const object = (await request.json()) as Dependency;
    const safe = { metadata: object.metadata, ...(params.plural === 'configmaps' ? { data: object.data } : {}) };
    dependencies.set(`${params.namespace}/${params.plural}/${params.name}`, safe);
    return HttpResponse.json(safe);
  }),
];
