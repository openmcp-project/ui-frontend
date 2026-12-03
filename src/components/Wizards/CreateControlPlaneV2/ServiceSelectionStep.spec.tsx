import { cleanup, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { ServiceKey } from '../../../spaces/controlPlaneV2/helpers/controlPlaneV2Services.ts';
import { useManagedServicesQuery } from '../../../spaces/mcp/hooks/useManagedServicesQuery.ts';
import { ServiceSelection } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import { ServiceSelectionStep } from './ServiceSelectionStep.tsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../../hooks/useCopyToClipboard.ts', () => ({
  useCopyToClipboard: () => ({ copyToClipboard: vi.fn() }),
}));

vi.mock('../../Yaml/YamlViewer.tsx', () => ({
  YamlViewer: ({ yamlString }: { yamlString: string }) => <pre>{yamlString}</pre>,
}));

const fakeUseManagedServicesQuery: typeof useManagedServicesQuery = () => ({
  managedServicesData: null,
  services: [],
  crossplaneProviders: [],
  isLoading: false,
  error: null,
});

const originalScrollIntoView = Element.prototype.scrollIntoView;
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterAll(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
});
afterEach(cleanup);

function step(services: ServiceSelection, activeService?: ServiceKey, showLandscaper = false) {
  return (
    <ServiceSelectionStep
      services={services}
      activeService={activeService}
      showLandscaper={showLandscaper}
      resourceName="my-control-plane"
      resourceNamespace="my-workspace"
      useManagedServicesQuery={fakeUseManagedServicesQuery}
      onServicesChange={() => {}}
      onActiveServiceChange={() => {}}
    />
  );
}

describe('ServiceSelectionStep YAML preview', () => {
  it('shows an instructional empty state with no tabs, actions, or active card', () => {
    const { container, getByTestId } = render(step({}, 'crossplane'));

    expect(
      getByTestId('services-yaml-empty-state').querySelector('ui5-illustrated-message')?.getAttribute('title-text'),
    ).toBe('ServiceSelectionStep.yamlPreviewEmptyTitle');
    expect(container.querySelectorAll('[data-testid="services-yaml-tabs"]')).toHaveLength(0);
    expect(container.querySelector('[data-testid^="services-yaml-content-"]')).toBeNull();
    expect(container.querySelector('[data-testid$="-yaml-button"]')).toBeNull();
    expect(getByTestId('services-yaml-preview').querySelector('ui5-button')).toBeNull();
    expect(getByTestId('service-crossplane-card').className).not.toMatch(/rowActive/);
  });

  it('renders tabs and YAML buttons only for selected services', () => {
    const { container, getByTestId } = render(
      step({ flux: { selected: true, version: 'v2.0.0' }, ocm: { selected: false } }, 'ocm'),
    );

    expect(container.querySelectorAll('[data-testid^="services-yaml-tab-"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="services-yaml-tab-ocm"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-testid="service-ocm-yaml-button"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-testid="service-flux-yaml-button"]')).toHaveLength(1);
    expect(parse(getByTestId('services-yaml-content-flux').textContent ?? '')).toMatchObject({
      kind: 'Flux',
      spec: { version: 'v2.0.0' },
    });
    expect(getByTestId('service-flux-card').className).toMatch(/rowActive/);
  });

  it('switches to a remaining selection when the active service is deselected', () => {
    const { container, getByTestId, rerender } = render(
      step({ flux: { selected: true }, ocm: { selected: true } }, 'ocm'),
    );
    expect(parse(getByTestId('services-yaml-content-ocm').textContent ?? '')).toMatchObject({ kind: 'OCM' });

    rerender(step({ flux: { selected: true }, ocm: { selected: false } }, 'ocm'));

    expect(container.querySelectorAll('[data-testid="services-yaml-tab-ocm"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-testid="services-yaml-content-ocm"]')).toHaveLength(0);
    expect(parse(getByTestId('services-yaml-content-flux').textContent ?? '')).toMatchObject({ kind: 'Flux' });
    expect(getByTestId('service-flux-card').className).toMatch(/rowActive/);
    expect(getByTestId('service-ocm-card').className).not.toMatch(/rowActive/);
  });

  it('restores the empty state when the last service is deselected', () => {
    const { container, getByTestId, rerender } = render(step({ flux: { selected: true } }, 'flux'));
    expect(container.querySelectorAll('[data-testid="services-yaml-content-flux"]')).toHaveLength(1);

    rerender(step({ flux: { selected: false } }, 'flux'));

    expect(container.querySelectorAll('[data-testid="services-yaml-empty-state"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="services-yaml-tabs"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-testid="services-yaml-content-flux"]')).toHaveLength(0);
    expect(getByTestId('service-flux-card').className).not.toMatch(/rowActive/);
  });

  it('excludes a selected service hidden by its feature toggle', () => {
    const { container, getByTestId, rerender } = render(step({ landscaper: { selected: true } }, 'landscaper'));

    expect(container.querySelectorAll('[data-testid="services-yaml-empty-state"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="services-yaml-tab-landscaper"]')).toHaveLength(0);

    rerender(step({ landscaper: { selected: true } }, 'landscaper', true));

    expect(container.querySelectorAll('[data-testid="services-yaml-tab-landscaper"]')).toHaveLength(1);
    expect(parse(getByTestId('services-yaml-content-landscaper').textContent ?? '')).toMatchObject({
      kind: 'Landscaper',
    });
  });
});
