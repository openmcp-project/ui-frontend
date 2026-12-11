import '@ui5/webcomponents-cypress-commands';
import type { MockedResponse } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { FeatureToggleProvider } from '../../../context/FeatureToggleContext.tsx';
import { FrontendConfigContext, defaultBranding } from '../../../context/FrontendConfigContext.tsx';
import { useAuthOnboarding } from '../../../spaces/onboarding/auth/AuthContextOnboarding.tsx';
import { ManagedControlPlaneV2 } from '../../../spaces/onboarding/types/ControlPlane.ts';
import { useCreateControlPlaneV2GraphQL } from '../../../spaces/controlPlaneV2/hooks/useCreateControlPlaneV2GraphQL.ts';
import { useUpdateControlPlaneV2GraphQL } from '../../../spaces/controlPlaneV2/hooks/useUpdateControlPlaneV2GraphQL.ts';
import type { McpV2Input } from '../../../spaces/mcp/schemas/mcpV2Input.schema.ts';
import { useUpdateCrossplane } from '../../../spaces/mcp/hooks/useUpdateCrossplane.ts';
import { useCreateFlux } from '../../../spaces/mcp/hooks/useCreateFlux.ts';
import { useDeleteFlux } from '../../../spaces/mcp/hooks/useDeleteFlux.ts';
import { useCreateLandscaper } from '../../../spaces/mcp/hooks/useCreateLandscaper.ts';
import { useUpdateLandscaper } from '../../../spaces/mcp/hooks/useUpdateLandscaper.ts';
import { useCreateEso } from '../../../spaces/mcp/hooks/useCreateEso.ts';
import { useDeleteEso } from '../../../spaces/mcp/hooks/useDeleteEso.ts';
import { useCreateOcm } from '../../../spaces/mcp/hooks/useCreateOcm.ts';
import { useDeleteOcm } from '../../../spaces/mcp/hooks/useDeleteOcm.ts';
import { useCreateKro } from '../../../spaces/mcp/hooks/useCreateKro.ts';
import { useUpdateKro } from '../../../spaces/mcp/hooks/useUpdateKro.ts';
import { useDeleteKro } from '../../../spaces/mcp/hooks/useDeleteKro.ts';
import { useManagedServicesQuery } from '../../../spaces/mcp/hooks/useManagedServicesQuery.ts';
import {
  GetCrossplaneDocument,
  GetFluxDocument,
  GetLandscaperDocument,
  GetExternalSecretsOperatorDocument,
  GetOcmDocument,
  GetKroDocument,
  GetMetricsOperatorDocument,
} from '../../../types/__generated__/graphql/graphql.ts';
import { CreateControlPlaneV2WizardContainer } from './CreateControlPlaneV2WizardContainer.tsx';

describe('CreateManagedControlPlaneV2WizardContainer', () => {
  let createPayload: McpV2Input | null = null;
  let updatePayload: McpV2Input | null = null;

  const mockMutationResult = (input: McpV2Input) => ({
    metadata: {
      uid: null,
      name: input.name,
      namespace: input.namespace,
    },
    status: {
      phase: 'Ready',
    },
  });

  const fakeUseAuthOnboarding = (() => ({
    user: { email: 'user@example.com' },
  })) as typeof useAuthOnboarding;

  const fakeUseCreateMcp: typeof useCreateControlPlaneV2GraphQL = () => ({
    createMcp: async (input: McpV2Input) => {
      createPayload = input;
      return mockMutationResult(input);
    },
    loading: false,
    error: undefined,
  });

  const fakeUseUpdateMcp: typeof useUpdateControlPlaneV2GraphQL = () => ({
    updateMcp: async (input: McpV2Input) => {
      updatePayload = input;
      return mockMutationResult(input);
    },
    loading: false,
    error: undefined,
  });

  const fakeUseManagedServicesQuery: typeof useManagedServicesQuery = () => ({
    managedServicesData: null,
    services: [
      {
        name: 'crossplane',
        kind: 'Crossplane',
        apiVersion: 'crossplane.services.open-control-plane.io/v1alpha1',
        versions: [{ version: 'v1.20.1-1' }, { version: 'v2.0.8' }],
      },
      {
        name: 'flux',
        kind: 'Flux',
        apiVersion: 'flux.services.open-control-plane.io/v1alpha1',
        versions: [{ version: '2.8.3' }, { version: 'v2.18.2' }],
      },
      {
        name: 'landscaper',
        kind: 'Landscaper',
        apiVersion: 'landscaper.services.open-control-plane.io/v1alpha2',
        versions: [{ version: 'v1.0.5' }, { version: 'v1.2.0' }, { version: 'v1.2.2' }, { version: 'v1.4.0' }],
      },
      {
        name: 'external-secrets-operator',
        kind: 'ExternalSecretsOperator',
        apiVersion: 'external-secrets.services.open-control-plane.io/v1alpha1',
        versions: [{ version: 'v1.3.2' }, { version: 'v2.4.1' }],
      },
      {
        name: 'ocm',
        kind: 'OCM',
        apiVersion: 'ocm.services.open-control-plane.io/v1alpha1',
        versions: [{ version: 'v0.6.0' }, { version: 'v0.16.0' }],
      },
      {
        name: 'kro',
        kind: 'KRO',
        apiVersion: 'kro.services.open-control-plane.io/v1alpha1',
        versions: [{ version: 'v0.9.0' }, { version: 'v0.9.4' }],
      },
      {
        name: 'metrics-operator',
        kind: 'MetricsOperator',
        apiVersion: 'metrics.services.open-control-plane.io/v1alpha1',
        versions: [],
      },
    ],
    crossplaneProviders: [
      { name: 'provider-btp', versions: [{ version: 'v1.3.0' }, { version: 'v2.2.0' }] },
      { name: 'provider-helm', versions: [{ version: 'v1.0.1' }, { version: 'v1.4.0' }] },
      { name: 'provider-kubernetes', versions: [{ version: 'v0.15.0' }, { version: 'v1.2.1' }] },
    ],
    isLoading: false,
    error: null,
  });

  before(() => {
    cy.on('uncaught:exception', (err) => {
      if (err.message.includes('module is not defined')) return false;
    });
  });

  beforeEach(() => {
    createPayload = null;
    updatePayload = null;
  });

  const buildFrontendConfig = (showLandscaperCard: boolean) => ({
    documentationBaseUrl: '',
    feedbackUrl: null,
    githubBaseUrl: '',
    branding: defaultBranding,
    featureToggles: {
      markMcpV1asDeprecated: false,
      enableHeadlamp: false,
      showLandscaperCard,
    },
  });

  const mountWizard = (
    props: Partial<React.ComponentProps<typeof CreateControlPlaneV2WizardContainer>> = {},
    mocks: readonly MockedResponse[] = [],
    showLandscaperCard = false,
  ) => {
    cy.mount(
      <FrontendConfigContext.Provider value={buildFrontendConfig(showLandscaperCard)}>
        <FeatureToggleProvider>
          <MockedProvider mocks={mocks}>
            <CreateControlPlaneV2WizardContainer
              isOpen={true}
              setIsOpen={() => {}}
              projectName="my-project"
              workspaceName="my-workspace"
              useManagedServicesQuery={fakeUseManagedServicesQuery}
              useCreateManagedControlPlaneV2GraphQL={fakeUseCreateMcp}
              useUpdateManagedControlPlaneV2GraphQL={fakeUseUpdateMcp}
              useAuthOnboarding={fakeUseAuthOnboarding}
              {...props}
            />
          </MockedProvider>
        </FeatureToggleProvider>
      </FrontendConfigContext.Provider>,
    );
  };

  // ── Create mode ───────────────────────────────────────────────────────────

  it('creates a new MCP with name and default member', () => {
    mountWizard();

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Create').click();

    cy.then(() => {
      cy.wrap(createPayload).should('not.be.null');
      cy.wrap(createPayload!.name).should('eq', 'my-new-mcp');
      cy.wrap(createPayload!.displayName).should('eq', '');
      cy.wrap(createPayload!.namespace).should('eq', 'my-project--ws-my-workspace');
    });
  });

  it('creates a control plane with an optional display name shown in the summary', () => {
    mountWizard();

    cy.get('#chargingTargetType').should('not.exist');
    cy.get('#chargingTarget').should('not.exist');
    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('[data-testid="display-name-input"]').typeIntoUi5Input('My Control Plane');
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Back').click();
    cy.get('[data-testid="display-name-input"]').should('have.value', 'My Control Plane');
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('[data-testid="display-name-summary"]').should('contain.text', 'My Control Plane');
    cy.get('ui5-button').contains('Create').click();

    cy.then(() => {
      cy.wrap(createPayload!.name).should('eq', 'my-new-mcp');
      cy.wrap(createPayload!.displayName).should('eq', 'My Control Plane');
    });
  });

  it('sends staticEgressIp when the checkbox is checked', () => {
    mountWizard();

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    cy.get('[data-testid="static-egress-ip-checkbox"]').should('not.have.attr', 'disabled');
    cy.get('[data-testid="static-egress-ip-checkbox"]').toggleUi5Checkbox();
    cy.get('[data-testid="static-egress-ip-checkbox"]').invoke('prop', 'checked').should('equal', true);
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Create').click();

    cy.then(() => cy.wrap(createPayload!.staticEgressIp).should('eq', true));
  });

  it('does not send staticEgressIp by default', () => {
    mountWizard();

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Create').click();

    cy.then(() => cy.wrap(createPayload!.staticEgressIp).should('eq', false));
  });

  it('shows Static Egress IP as Enabled in the summarize step when checked', () => {
    mountWizard();

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    cy.get('[data-testid="static-egress-ip-checkbox"]').toggleUi5Checkbox();
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize

    cy.contains('Static Egress IP').should('be.visible');
  });

  it('does not show Static Egress IP row in the summarize step when not checked', () => {
    mountWizard();

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize

    cy.contains('Static Egress IP').should('not.exist');
  });

  it('shows the success step after a successful create', () => {
    mountWizard();

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Next').click();
    cy.get('ui5-button').contains('Create').click();

    cy.get('ui5-button').contains('Close').should('exist');
  });

  // ── Landscaper feature toggle ────────────────────────────────────────────

  it('hides the Landscaper service option in create mode when the feature toggle is off', () => {
    mountWizard({}, [], false);

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection

    cy.get('[data-testid="service-landscaper-checkbox"]').should('not.exist');
  });

  it('shows the Landscaper service option in create mode when the feature toggle is on', () => {
    mountWizard({}, [], true);

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection

    cy.get('[data-testid="service-landscaper-checkbox"]').should('exist');
  });

  // ── Services YAML preview ────────────────────────────────────────────────

  describe('services YAML preview', () => {
    const goToServicesStep = () => {
      cy.get('#name').typeIntoUi5Input('my-new-mcp');
      cy.get('ui5-button').contains('Next').click(); // metadata → members
      cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    };

    it('shows the control-plane tab by default when no service is selected', () => {
      mountWizard();
      goToServicesStep();

      cy.get('[data-testid="summarize-yaml-preview"]').should('exist');
      cy.get('[data-testid="summarize-yaml-tab-controlplane"]').invoke('prop', 'selected').should('equal', true);
      cy.get('[data-testid="summarize-yaml-content-controlplane"]').should('exist');
    });

    it('follows the service the user last changed and renders its YAML', () => {
      mountWizard();
      goToServicesStep();

      cy.get('[data-testid="service-flux-checkbox"]').toggleUi5Checkbox();

      cy.get('[data-testid="summarize-yaml-tab-flux"]').invoke('prop', 'selected').should('equal', true);
      cy.get('[data-testid="summarize-yaml-content-flux"]').should(
        'contain.text',
        'flux.services.open-control-plane.io',
      );
      cy.get('[data-testid="service-flux-card"]')
        .invoke('attr', 'class')
        .should('match', /rowActive/);
    });

    it('switches the preview by selecting the OCM tab after crossplane was last changed', () => {
      mountWizard();
      goToServicesStep();

      // Select both OCM and crossplane so both tabs exist; crossplane selection switches the active tab to crossplane
      cy.get('[data-testid="service-ocm-checkbox"]').toggleUi5Checkbox();
      cy.get('[data-testid="service-crossplane-checkbox"]').toggleUi5Checkbox();

      // Switch back to the OCM tab via the YAML preview tab strip
      cy.get('[data-testid="summarize-yaml-tabs"]').then(($el) => {
        const ocmTab = $el[0].querySelector('[data-tab-key="ocm"]');
        $el[0].dispatchEvent(new CustomEvent('tab-select', { detail: { tab: ocmTab, tabIndex: 1 }, bubbles: true }));
      });

      cy.get('[data-testid="summarize-yaml-tab-ocm"]').invoke('prop', 'selected').should('equal', true);
      cy.get('[data-testid="summarize-yaml-content-ocm"]').should('exist');
    });

    it('switches the preview via the tabs', () => {
      mountWizard();
      goToServicesStep();

      // Select KRO so its tab appears
      cy.get('[data-testid="service-kro-checkbox"]').toggleUi5Checkbox();

      // Switch to the control-plane tab first (via tab-select, so we can then switch back to KRO)
      cy.get('[data-testid="summarize-yaml-tabs"]').then(($el) => {
        const cpTab = $el[0].querySelector('[data-tab-key="controlplane"]');
        $el[0].dispatchEvent(new CustomEvent('tab-select', { detail: { tab: cpTab, tabIndex: 0 }, bubbles: true }));
      });

      // Now switch to the KRO tab via tab-select to verify tab switching works
      cy.get('[data-testid="summarize-yaml-tabs"]').then(($el) => {
        const kroTab = $el[0].querySelector('[data-tab-key="kro"]');
        $el[0].dispatchEvent(new CustomEvent('tab-select', { detail: { tab: kroTab, tabIndex: 0 }, bubbles: true }));
      });

      cy.get('[data-testid="summarize-yaml-content-kro"]').should('exist');
      cy.get('[data-testid="service-kro-card"]')
        .invoke('attr', 'class')
        .should('match', /rowActive/);
    });

    it('opens on the requested service when initialService is set and that service is installed', () => {
      mountWizard({ isEditMode: true, initialData: existingMcp, initialService: 'externalSecretsOperator' }, [
        notInstalledCrossplaneMock,
        notInstalledFluxMock,
        notInstalledLandscaperMock,
        installedEsoMock('v1.3.2'),
        notInstalledOcmMock,
        notInstalledKroMock,
        notInstalledMetricsOperatorMock,
      ]);
      cy.get('ui5-button').contains('Next').click(); // metadata → members
      cy.get('ui5-button').contains('Next').click(); // members → componentSelection

      cy.get('[data-testid="summarize-yaml-content-externalSecretsOperator"]').should('exist');
    });
  });

  // ── Edit mode ─────────────────────────────────────────────────────────────

  const existingMcp: ManagedControlPlaneV2 = {
    metadata: {
      name: 'existing-mcp',
      namespace: 'project-my-project--ws-my-workspace',
      creationTimestamp: '2024-01-01T00:00:00Z',
      annotations: {
        'openmcp.cloud/display-name': 'Existing MCP',
      },
      labels: {},
    },
    spec: {
      iam: {
        oidc: {
          defaultProvider: {
            roleBindings: [
              {
                roleRefs: [{ kind: 'ClusterRole', name: 'admin', namespace: null }],
                subjects: [{ kind: 'User', name: 'admin@example.com', apiGroup: null, namespace: null }],
              },
              {
                roleRefs: [{ kind: 'ClusterRole', name: 'view', namespace: null }],
                subjects: [{ kind: 'User', name: 'viewer@example.com', apiGroup: null, namespace: null }],
              },
            ],
          },
          extraProviders: null,
        },
        tokens: null,
      },
    },
    status: null,
  };

  const kpiVariables = { name: existingMcp.metadata.name, namespace: existingMcp.metadata.namespace };

  // Not-installed responses for the KPI status queries the wizard always fires in edit mode —
  // every edit-mode test needs all seven mocked (installed or not) or Apollo has no matching mock to resolve.
  const notInstalledCrossplaneMock: MockedResponse = {
    request: { query: GetCrossplaneDocument, variables: kpiVariables },
    result: { data: { crossplane_services_open_control_plane_io: { v1alpha1: { Crossplane: null } } } },
  };
  const notInstalledFluxMock: MockedResponse = {
    request: { query: GetFluxDocument, variables: kpiVariables },
    result: { data: { flux_services_open_control_plane_io: { v1alpha1: { Flux: null } } } },
  };
  const notInstalledLandscaperMock: MockedResponse = {
    request: { query: GetLandscaperDocument, variables: kpiVariables },
    result: { data: { landscaper_services_open_control_plane_io: { v1alpha2: { Landscaper: null } } } },
  };
  const notInstalledEsoMock: MockedResponse = {
    request: { query: GetExternalSecretsOperatorDocument, variables: kpiVariables },
    result: {
      data: { external_secrets_services_open_control_plane_io: { v1alpha1: { ExternalSecretsOperator: null } } },
    },
  };
  const notInstalledOcmMock: MockedResponse = {
    request: { query: GetOcmDocument, variables: kpiVariables },
    result: { data: { ocm_services_open_control_plane_io: { v1alpha1: { OCM: null } } } },
  };
  const notInstalledKroMock: MockedResponse = {
    request: { query: GetKroDocument, variables: kpiVariables },
    result: { data: { kro_services_open_control_plane_io: { v1alpha1: { Kro: null } } } },
  };
  const notInstalledMetricsOperatorMock: MockedResponse = {
    request: { query: GetMetricsOperatorDocument, variables: kpiVariables },
    result: { data: { metrics_services_open_control_plane_io: { v1alpha1: { MetricsOperator: null } } } },
  };

  const installedCrossplaneMock = (version: string, providers: { name: string; version: string }[] = []) =>
    ({
      request: { query: GetCrossplaneDocument, variables: kpiVariables },
      result: {
        data: {
          crossplane_services_open_control_plane_io: {
            v1alpha1: {
              Crossplane: {
                kind: 'Crossplane',
                metadata: { name: existingMcp.metadata.name, namespace: existingMcp.metadata.namespace },
                spec: { version, providers },
                status: { conditions: [] },
              },
            },
          },
        },
      },
    }) satisfies MockedResponse;

  const installedFluxMock = (version: string) =>
    ({
      request: { query: GetFluxDocument, variables: kpiVariables },
      result: {
        data: {
          flux_services_open_control_plane_io: {
            v1alpha1: {
              Flux: {
                metadata: { name: existingMcp.metadata.name, namespace: existingMcp.metadata.namespace },
                spec: { version },
                status: { conditions: [] },
              },
            },
          },
        },
      },
    }) satisfies MockedResponse;

  const installedLandscaperMock = (version: string) =>
    ({
      request: { query: GetLandscaperDocument, variables: kpiVariables },
      result: {
        data: {
          landscaper_services_open_control_plane_io: {
            v1alpha2: {
              Landscaper: {
                metadata: { name: existingMcp.metadata.name, namespace: existingMcp.metadata.namespace },
                spec: { version },
                status: { phase: 'Ready', conditions: [] },
              },
            },
          },
        },
      },
    }) satisfies MockedResponse;

  const installedOcmMock = (version: string) =>
    ({
      request: { query: GetOcmDocument, variables: kpiVariables },
      result: {
        data: {
          ocm_services_open_control_plane_io: {
            v1alpha1: {
              OCM: {
                metadata: { name: existingMcp.metadata.name, namespace: existingMcp.metadata.namespace },
                spec: { version },
                status: { conditions: [] },
              },
            },
          },
        },
      },
    }) satisfies MockedResponse;

  const installedKroMock = (version: string) =>
    ({
      request: { query: GetKroDocument, variables: kpiVariables },
      result: {
        data: {
          kro_services_open_control_plane_io: {
            v1alpha1: {
              Kro: {
                metadata: { name: existingMcp.metadata.name, namespace: existingMcp.metadata.namespace },
                spec: { version },
                status: { conditions: [] },
              },
            },
          },
        },
      },
    }) satisfies MockedResponse;

  const installedEsoMock = (version: string) =>
    ({
      request: { query: GetExternalSecretsOperatorDocument, variables: kpiVariables },
      result: {
        data: {
          external_secrets_services_open_control_plane_io: {
            v1alpha1: {
              ExternalSecretsOperator: {
                metadata: { name: existingMcp.metadata.name, namespace: existingMcp.metadata.namespace },
                spec: { version },
                status: { conditions: [] },
              },
            },
          },
        },
      },
    }) satisfies MockedResponse;

  it('pre-fills the name field from initialData in edit mode', () => {
    mountWizard({ isEditMode: true, initialData: existingMcp }, [
      notInstalledCrossplaneMock,
      notInstalledFluxMock,
      notInstalledLandscaperMock,
      notInstalledEsoMock,
      notInstalledOcmMock,
      notInstalledKroMock,
      notInstalledMetricsOperatorMock,
    ]);

    cy.get('#name').should('have.value', 'existing-mcp');
    cy.get('[data-testid="display-name-input"]').should('have.value', 'Existing MCP');
  });

  it('shows the static egress IP checkbox checked and locked when already enabled', () => {
    mountWizard(
      {
        isEditMode: true,
        initialData: {
          ...existingMcp,
          metadata: {
            ...existingMcp.metadata,
            annotations: {
              ...existingMcp.metadata.annotations,
              'egress-ip.platform.open-control-plane.io/enabled': 'true',
            },
          },
        },
      },
      [
        notInstalledCrossplaneMock,
        notInstalledFluxMock,
        notInstalledLandscaperMock,
        notInstalledEsoMock,
        notInstalledOcmMock,
        notInstalledKroMock,
        notInstalledMetricsOperatorMock,
      ],
    );

    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    cy.get('[data-testid="static-egress-ip-checkbox"]').invoke('prop', 'checked').should('equal', true);
    cy.get('[data-testid="static-egress-ip-checkbox"]').invoke('prop', 'disabled').should('equal', true);
  });

  it('pre-fills members from initialData roleBindings in edit mode', () => {
    mountWizard({ isEditMode: true, initialData: existingMcp }, [
      notInstalledCrossplaneMock,
      notInstalledFluxMock,
      notInstalledLandscaperMock,
      notInstalledEsoMock,
      notInstalledOcmMock,
      notInstalledKroMock,
      notInstalledMetricsOperatorMock,
    ]);

    // navigate to members step
    cy.get('ui5-button').contains('Next').click();

    cy.contains('admin@example.com').should('exist');
    cy.contains('viewer@example.com').should('exist');
  });

  it('calls updateMcp with correct payload on submit in edit mode', () => {
    mountWizard({ isEditMode: true, initialData: existingMcp }, [
      notInstalledCrossplaneMock,
      notInstalledFluxMock,
      notInstalledLandscaperMock,
      notInstalledEsoMock,
      notInstalledOcmMock,
      notInstalledKroMock,
      notInstalledMetricsOperatorMock,
    ]);

    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    // Wait for KPI queries to resolve — Next is disabled until hasPrefilledServices is true
    cy.get('ui5-button').contains('Next').invoke('prop', 'disabled').should('be.false');
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Update').click();

    cy.then(() => {
      cy.wrap(updatePayload).should('not.be.null');
      cy.wrap(updatePayload!.name).should('eq', 'existing-mcp');
      cy.wrap(updatePayload!.displayName).should('eq', 'Existing MCP');
      cy.wrap(updatePayload!.namespace).should('eq', 'project-my-project--ws-my-workspace');
      // two role bindings — the ClusterRoles of the existing bindings are written back unchanged
      cy.wrap(updatePayload!.roleBindings).should('have.length', 2);
      cy.wrap(updatePayload!.roleBindings.map((rb) => rb.roleRefs.map((ref) => ref.name))).should('deep.equal', [
        ['admin'],
        ['view'],
      ]);
    });
    cy.then(() => cy.wrap(createPayload).should('be.null'));
  });

  ['Renamed Control Plane', ''].forEach((displayName) => {
    it(`saves an edited display name (${displayName || 'cleared'}) without changing the resource name`, () => {
      mountWizard({ isEditMode: true, initialData: existingMcp }, [
        notInstalledCrossplaneMock,
        notInstalledFluxMock,
        notInstalledLandscaperMock,
        notInstalledEsoMock,
        notInstalledOcmMock,
        notInstalledKroMock,
        notInstalledMetricsOperatorMock,
      ]);

      cy.get('[data-testid="display-name-input"]').then(($el) => {
        $el[0].dispatchEvent(new CustomEvent('input', { detail: { value: displayName }, bubbles: true }));
      });
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      if (displayName) {
        cy.get('[data-testid="display-name-summary"]').should('contain.text', displayName);
      } else {
        cy.get('[data-testid="display-name-summary"]').should('not.exist');
      }
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(updatePayload!.name).should('eq', 'existing-mcp');
        cy.wrap(updatePayload!.displayName).should('eq', displayName);
      });
    });
  });

  it('pre-fills charging target fields from initialData labels in edit mode', () => {
    mountWizard(
      {
        isEditMode: true,
        initialData: {
          ...existingMcp,
          metadata: {
            ...existingMcp.metadata,
            labels: {
              'openmcp.cloud.sap/charging-target': 'global-account-id-123',
              'openmcp.cloud.sap/charging-target-type': 'btp',
            },
          },
        },
      },
      [
        notInstalledCrossplaneMock,
        notInstalledFluxMock,
        notInstalledLandscaperMock,
        notInstalledEsoMock,
        notInstalledOcmMock,
        notInstalledKroMock,
        notInstalledMetricsOperatorMock,
      ],
    );

    cy.get('#chargingTargetType').invoke('prop', 'value').should('eq', 'btp');
    cy.get('#chargingTarget').should('have.value', 'global-account-id-123');
  });

  it('saves an edited charging target to the updateMcp payload on submit', () => {
    mountWizard({ isEditMode: true, initialData: existingMcp }, [
      notInstalledCrossplaneMock,
      notInstalledFluxMock,
      notInstalledLandscaperMock,
      notInstalledEsoMock,
      notInstalledOcmMock,
      notInstalledKroMock,
      notInstalledMetricsOperatorMock,
    ]);

    cy.get('#chargingTargetType').then(($el) => {
      const fakeOption = document.createElement('div');
      fakeOption.dataset.value = 'btp';
      $el[0].dispatchEvent(new CustomEvent('change', { detail: { selectedOption: fakeOption }, bubbles: true }));
    });
    cy.get('#chargingTarget').typeIntoUi5Input('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    cy.get('ui5-button').contains('Next').invoke('prop', 'disabled').should('be.false');
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Update').click();

    cy.then(() => {
      cy.wrap(updatePayload!.chargingTargetType).should('eq', 'btp');
      cy.wrap(updatePayload!.chargingTarget).should('eq', 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    });
  });

  it('shows the success step after a successful update in edit mode', () => {
    mountWizard({ isEditMode: true, initialData: existingMcp }, [
      notInstalledCrossplaneMock,
      notInstalledFluxMock,
      notInstalledLandscaperMock,
      notInstalledEsoMock,
      notInstalledOcmMock,
      notInstalledKroMock,
      notInstalledMetricsOperatorMock,
    ]);

    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    // Wait for KPI queries to resolve — Next is disabled until hasPrefilledServices is true
    cy.get('ui5-button').contains('Next').invoke('prop', 'disabled').should('be.false');
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Update').click();

    cy.get('ui5-button').contains('Close').should('exist');
  });

  it('shows an error dialog when updateMcp throws in edit mode', () => {
    const fakeFailingUpdate: typeof useUpdateControlPlaneV2GraphQL = () => ({
      updateMcp: async () => {
        throw new Error('Network error');
      },
      loading: false,
      error: undefined,
    });

    mountWizard(
      { isEditMode: true, initialData: existingMcp, useUpdateManagedControlPlaneV2GraphQL: fakeFailingUpdate },
      [
        notInstalledCrossplaneMock,
        notInstalledFluxMock,
        notInstalledLandscaperMock,
        notInstalledEsoMock,
        notInstalledOcmMock,
        notInstalledKroMock,
        notInstalledMetricsOperatorMock,
      ],
    );

    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    // Wait for KPI queries to resolve — Next is disabled until hasPrefilledServices is true
    cy.get('ui5-button').contains('Next').invoke('prop', 'disabled').should('be.false');
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Update').click();

    // wizard should stay on summarize step and surface the backend error
    cy.contains('Network error').should('exist');
    cy.get('ui5-button').contains('Update').should('exist');
  });

  // ── Landscaper feature toggle in edit mode ──────────────────────────────

  it('hides the Landscaper service option in edit mode when not installed and the feature toggle is off', () => {
    mountWizard(
      { isEditMode: true, initialData: existingMcp },
      [
        notInstalledCrossplaneMock,
        notInstalledFluxMock,
        notInstalledLandscaperMock,
        notInstalledEsoMock,
        notInstalledOcmMock,
        notInstalledKroMock,
        notInstalledMetricsOperatorMock,
      ],
      false,
    );

    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection

    cy.get('[data-testid="service-landscaper-checkbox"]').should('not.exist');
  });

  it('shows an already-installed Landscaper in edit mode even when the feature toggle is off', () => {
    mountWizard(
      { isEditMode: true, initialData: existingMcp },
      [
        notInstalledCrossplaneMock,
        notInstalledFluxMock,
        installedLandscaperMock('v1.0.5'),
        notInstalledEsoMock,
        notInstalledOcmMock,
        notInstalledKroMock,
        notInstalledMetricsOperatorMock,
      ],
      false,
    );

    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection

    cy.get('[data-testid="service-landscaper-checkbox"]').should('exist').should('have.attr', 'checked');
  });

  // ── Custom identity providers ────────────────────────────────────────────

  const existingMcpWithExtraProvider: ManagedControlPlaneV2 = {
    metadata: {
      name: 'existing-mcp-with-idp',
      namespace: 'project-my-project--ws-my-workspace',
      creationTimestamp: '2024-01-01T00:00:00Z',
      annotations: {
        'openmcp.cloud/display-name': 'Existing MCP with custom IdP',
      },
      labels: {},
    },
    spec: {
      iam: {
        oidc: {
          defaultProvider: {
            roleBindings: [
              {
                roleRefs: [{ kind: 'ClusterRole', name: 'admin', namespace: null }],
                subjects: [{ kind: 'User', name: 'admin@example.com', apiGroup: null, namespace: null }],
              },
            ],
          },
          extraProviders: [
            {
              name: 'custom',
              issuer: 'https://openmcp.accounts.ondemand.com',
              clientID: 'client-id-1',
              usernameClaim: 'email',
              usernamePrefix: null,
              groupsClaim: null,
              groupsPrefix: null,
              extraScopes: null,
              roleBindings: [
                {
                  roleRefs: [{ kind: 'ClusterRole', name: 'cluster-admin', namespace: null }],
                  subjects: [{ kind: 'User', name: 'bob@example.com', apiGroup: null, namespace: null }],
                },
              ],
            },
          ],
        },
        tokens: null,
      },
    },
    status: null,
  };

  // The IdP fixture above has its own name/namespace, so it needs its own set of
  // not-installed KPI mocks (Apollo mock matching is keyed on query variables).
  const idpKpiVariables = {
    name: existingMcpWithExtraProvider.metadata.name,
    namespace: existingMcpWithExtraProvider.metadata.namespace,
  };
  const idpKpiMocks: MockedResponse[] = [
    {
      request: { query: GetCrossplaneDocument, variables: idpKpiVariables },
      result: { data: { crossplane_services_open_control_plane_io: { v1alpha1: { Crossplane: null } } } },
    },
    {
      request: { query: GetFluxDocument, variables: idpKpiVariables },
      result: { data: { flux_services_open_control_plane_io: { v1alpha1: { Flux: null } } } },
    },
    {
      request: { query: GetLandscaperDocument, variables: idpKpiVariables },
      result: { data: { landscaper_services_open_control_plane_io: { v1alpha2: { Landscaper: null } } } },
    },
    {
      request: { query: GetExternalSecretsOperatorDocument, variables: idpKpiVariables },
      result: {
        data: { external_secrets_services_open_control_plane_io: { v1alpha1: { ExternalSecretsOperator: null } } },
      },
    },
    {
      request: { query: GetOcmDocument, variables: idpKpiVariables },
      result: { data: { ocm_services_open_control_plane_io: { v1alpha1: { OCM: null } } } },
    },
    {
      request: { query: GetKroDocument, variables: idpKpiVariables },
      result: { data: { kro_services_open_control_plane_io: { v1alpha1: { Kro: null } } } },
    },
    {
      request: { query: GetMetricsOperatorDocument, variables: idpKpiVariables },
      result: { data: { metrics_services_open_control_plane_io: { v1alpha1: { MetricsOperator: null } } } },
    },
  ];

  it('pre-fills extra-provider members from initialData in edit mode (regression: previously dropped)', () => {
    mountWizard({ isEditMode: true, initialData: existingMcpWithExtraProvider }, idpKpiMocks);

    cy.get('ui5-button').contains('Next').click(); // metadata → members

    cy.contains('admin@example.com').should('exist');
    cy.contains('custom').should('exist');
    cy.contains('bob@example.com').should('exist');
  });

  it('includes extraProviders in the update payload on submit (regression: previously dropped)', () => {
    mountWizard({ isEditMode: true, initialData: existingMcpWithExtraProvider }, idpKpiMocks);

    cy.get('ui5-button').contains('Next').click(); // metadata → members
    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    // Wait for KPI queries to resolve — Next is disabled until hasPrefilledServices is true
    cy.get('ui5-button').contains('Next').invoke('prop', 'disabled').should('be.false');
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Update').click();

    cy.then(() => {
      cy.wrap(updatePayload).should('not.be.null');
      cy.wrap(updatePayload!.extraProviders).should('have.length', 1);
      cy.wrap(updatePayload!.extraProviders[0].name).should('eq', 'custom');
      cy.wrap(updatePayload!.extraProviders[0].roleBindings).should('have.length', 1);
      // subject names round-trip unprefixed — the CRD adds the username prefix automatically
      cy.wrap(updatePayload!.extraProviders[0].roleBindings[0].subjects[0].name).should('eq', 'bob@example.com');
    });
  });

  it('adding a new identity provider via the wizard includes it in the create payload', () => {
    mountWizard();

    cy.get('#name').typeIntoUi5Input('my-new-mcp');
    cy.get('ui5-button').contains('Next').click(); // metadata → members

    cy.get('[data-testid="add-provider-button"]').click();
    cy.get('ui5-dialog[open]').should('exist');
    cy.get('[data-testid="provider-name-input"]').typeIntoUi5Input('custom');
    cy.get('[data-testid="provider-issuer-input"]').typeIntoUi5Input('https://example.com');
    cy.get('[data-testid="provider-client-id-input"]').typeIntoUi5Input('client-id-1');
    cy.get('[data-testid="save-provider-button"]').click();

    cy.contains('custom').should('exist');

    cy.get('ui5-button').contains('Next').click(); // members → componentSelection
    cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
    cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    cy.get('ui5-button').contains('Create').click();

    cy.then(() => {
      cy.wrap(createPayload).should('not.be.null');
      cy.wrap(createPayload!.extraProviders).should('have.length', 1);
      cy.wrap(createPayload!.extraProviders[0].name).should('eq', 'custom');
      cy.wrap(createPayload!.extraProviders[0].issuer).should('eq', 'https://example.com');
    });
  });

  it('deleting a provider with members shows a cascade-delete confirmation and removes both on confirm', () => {
    mountWizard({ isEditMode: true, initialData: existingMcpWithExtraProvider }, idpKpiMocks);

    cy.get('ui5-button').contains('Next').click(); // metadata → members

    cy.contains('custom').should('exist');
    cy.contains('bob@example.com').should('exist');

    cy.get('[data-testid="confirm-delete-provider-button"]').should('not.be.visible');
    cy.get('[data-testid="delete-provider-custom"]').click();
    cy.contains('Its 1 member will also be removed').should('exist');
    cy.get('[data-testid="confirm-delete-provider-button"]').should('be.visible').click();

    cy.get('[data-testid="delete-provider-custom"]').should('not.exist');
  });

  // ── Edit mode summarize step ────────────────────────────────────────────────

  describe('summarize step in edit mode', () => {
    const navigateToSummarize = (mocks: readonly MockedResponse[]) => {
      mountWizard({ isEditMode: true, initialData: existingMcp }, mocks);
      cy.get('ui5-button').contains('Next').click(); // metadata → members
      cy.get('ui5-button').contains('Next').click(); // members → componentSelection
      // Wait for KPI queries to resolve — Next is disabled until hasPrefilledServices is true
      cy.get('ui5-button').contains('Next').invoke('prop', 'disabled').should('be.false');
      cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
      cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
    };

    const allNotInstalled = [
      notInstalledCrossplaneMock,
      notInstalledFluxMock,
      notInstalledLandscaperMock,
      notInstalledEsoMock,
      notInstalledOcmMock,
      notInstalledKroMock,
      notInstalledMetricsOperatorMock,
    ];

    it('shows Update button instead of Create on the summarize step', () => {
      navigateToSummarize(allNotInstalled);
      cy.get('ui5-button').contains('Update').should('exist');
      cy.get('ui5-button').contains('Create').should('not.exist');
    });

    it('shows a removed provider in the providers section when it was deselected in edit mode', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useUpdateCrossplane: (() => ({
            update: async () => ({ data: undefined }),
            loading: false,
            error: undefined,
          })) as typeof useUpdateCrossplane,
        },
        [
          installedCrossplaneMock('v1.20.1-1', [{ name: 'provider-btp', version: '1.3.0' }]),
          notInstalledFluxMock,
          notInstalledLandscaperMock,
          notInstalledEsoMock,
          notInstalledOcmMock,
          notInstalledKroMock,
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click(); // metadata → members
      cy.get('ui5-button').contains('Next').click(); // members → componentSelection

      // Deselect provider-btp so it becomes a removal
      cy.get('[ui5-checkbox][text="btp"]').toggleUi5Checkbox();

      cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
      cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize

      // Removed provider should appear with its installed version
      cy.contains('provider-btp').should('exist');
      cy.contains('1.3.0').should('exist');
    });
  });

  // ── Edit mode — per-service create/update/delete mutations ─────────────────

  describe('service mutations based on previously-installed state', () => {
    let deleteFluxPayload: { name: string; namespace: string } | null = null;
    let updateLandscaperPayload: { namespace: string; name: string; object: unknown } | null = null;
    let updateCrossplanePayload: { namespace: string; name: string; object: unknown } | null = null;
    let createEsoPayload: { namespace: string; object: unknown } | null = null;
    let deleteOcmPayload: { name: string; namespace: string } | null = null;
    let createKroPayload: { namespace: string; object: unknown } | null = null;
    let updateKroPayload: { namespace: string; name: string; object: unknown } | null = null;
    let createLandscaperCalled = false;
    let createKroCalled = false;
    let deleteEsoCalled = false;
    let deleteKroCalled = false;

    beforeEach(() => {
      deleteFluxPayload = null;
      updateLandscaperPayload = null;
      updateCrossplanePayload = null;
      createEsoPayload = null;
      deleteOcmPayload = null;
      createKroPayload = null;
      updateKroPayload = null;
      createLandscaperCalled = false;
      createKroCalled = false;
      deleteEsoCalled = false;
      deleteKroCalled = false;
    });

    const fakeUseDeleteFlux: typeof useDeleteFlux = () => ({
      deleteFlux: async (variables) => {
        deleteFluxPayload = variables;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseUpdateLandscaper: typeof useUpdateLandscaper = () => ({
      update: async (variables) => {
        updateLandscaperPayload = variables;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseCreateLandscaper: typeof useCreateLandscaper = () => ({
      create: async () => {
        createLandscaperCalled = true;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseUpdateCrossplane: typeof useUpdateCrossplane = () => ({
      update: async (variables) => {
        updateCrossplanePayload = variables;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseCreateEso: typeof useCreateEso = () => ({
      create: async (variables) => {
        createEsoPayload = variables;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseDeleteEso: typeof useDeleteEso = () => ({
      deleteEso: async () => {
        deleteEsoCalled = true;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseDeleteOcm: typeof useDeleteOcm = () => ({
      deleteOcm: async (variables) => {
        deleteOcmPayload = variables;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseCreateKro: typeof useCreateKro = () => ({
      create: async (variables) => {
        createKroPayload = variables;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseUpdateKro: typeof useUpdateKro = () => ({
      update: async (variables) => {
        updateKroPayload = variables;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseCreateKroCalled: typeof useCreateKro = () => ({
      create: async () => {
        createKroCalled = true;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    const fakeUseDeleteKro: typeof useDeleteKro = () => ({
      deleteKro: async () => {
        deleteKroCalled = true;
        return { data: undefined };
      },
      loading: false,
      error: undefined,
    });

    it('deletes a previously installed service when deselected before submit', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useDeleteFlux: fakeUseDeleteFlux,
          useCreateFlux: (() => ({
            create: async () => {
              throw new Error('createFlux should not be called for a deselected, previously installed service');
            },
            loading: false,
            error: undefined,
          })) as typeof useCreateFlux,
        },
        [
          notInstalledCrossplaneMock,
          installedFluxMock('v2.18.2'),
          notInstalledLandscaperMock,
          notInstalledEsoMock,
          notInstalledOcmMock,
          notInstalledKroMock,
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click(); // metadata → members
      cy.get('ui5-button').contains('Next').click(); // members → componentSelection

      // Flux comes back pre-selected because it was reported as installed.
      cy.get('[data-testid="service-flux-checkbox"]').should('have.attr', 'checked');
      cy.get('[data-testid="service-flux-checkbox"]').toggleUi5Checkbox();

      cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
      cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(deleteFluxPayload).should('deep.equal', {
          name: existingMcp.metadata.name,
          namespace: existingMcp.metadata.namespace,
        });
      });
    });

    it('updates a previously installed service when its version changes', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useUpdateLandscaper: fakeUseUpdateLandscaper,
          useCreateLandscaper: fakeUseCreateLandscaper,
        },
        [
          notInstalledCrossplaneMock,
          notInstalledFluxMock,
          installedLandscaperMock('v1.0.5'),
          notInstalledEsoMock,
          notInstalledOcmMock,
          notInstalledKroMock,
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();

      cy.get('[data-testid="service-landscaper-checkbox"]').should('have.attr', 'checked');
      cy.get('[data-testid="service-landscaper-version"]').openDropDownByClick();
      cy.get('[data-testid="service-landscaper-version"]').clickDropdownMenuItemByText<Cypress.TriggerOptions>(
        'v1.2.0',
      );

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(createLandscaperCalled).should('equal', false);
        cy.wrap(updateLandscaperPayload).should('not.be.null');
        cy.wrap((updateLandscaperPayload!.object as { spec: { version: string } }).spec.version).should('eq', 'v1.2.0');
      });
    });

    it('drops a removed provider from a previously installed Crossplane on update', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useUpdateCrossplane: fakeUseUpdateCrossplane,
        },
        [
          installedCrossplaneMock('v1.20.1-1', [{ name: 'provider-btp', version: '1.3.0' }]),
          notInstalledFluxMock,
          notInstalledLandscaperMock,
          notInstalledEsoMock,
          notInstalledOcmMock,
          notInstalledKroMock,
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();

      // Wait for all KPI queries to resolve (hasPrefilledServices = true) — Next becomes enabled,
      // which also means provider-btp has been prefilled into the services state.
      cy.get('ui5-button').contains('Next').invoke('prop', 'disabled').should('be.false');
      cy.get('[data-testid="service-crossplane-checkbox"]').invoke('prop', 'checked').should('be.true');
      cy.get('[ui5-checkbox][text="btp"]').should('exist');
      cy.get('[ui5-checkbox][text="btp"]').toggleUi5Checkbox();

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(updateCrossplanePayload).should('not.be.null');
        cy.wrap((updateCrossplanePayload!.object as { spec: { providers: unknown[] } }).spec.providers).should(
          'deep.equal',
          [],
        );
      });
    });

    it('creates a not-previously-installed service that gets newly selected', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useCreateEso: fakeUseCreateEso,
          useDeleteEso: fakeUseDeleteEso,
        },
        [
          notInstalledCrossplaneMock,
          notInstalledFluxMock,
          notInstalledLandscaperMock,
          notInstalledEsoMock,
          notInstalledOcmMock,
          notInstalledKroMock,
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();

      cy.get('[data-testid="service-externalSecretsOperator-checkbox"]').should('not.have.attr', 'checked');
      cy.get('[data-testid="service-externalSecretsOperator-checkbox"]').toggleUi5Checkbox();

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(deleteEsoCalled).should('equal', false);
        cy.wrap(createEsoPayload).should('not.be.null');
      });
    });

    it('deletes a previously installed OCM service when deselected before submit', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useDeleteOcm: fakeUseDeleteOcm,
          useCreateOcm: (() => ({
            create: async () => {
              throw new Error('createOcm should not be called for a deselected, previously installed service');
            },
            loading: false,
            error: undefined,
          })) as typeof useCreateOcm,
        },
        [
          notInstalledCrossplaneMock,
          notInstalledFluxMock,
          notInstalledLandscaperMock,
          notInstalledEsoMock,
          installedOcmMock('v0.3.0'),
          notInstalledKroMock,
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click(); // metadata → members
      cy.get('ui5-button').contains('Next').click(); // members → componentSelection

      // OCM comes back pre-selected because it was reported as installed.
      cy.get('[data-testid="service-ocm-checkbox"]').should('have.attr', 'checked');
      cy.get('[data-testid="service-ocm-checkbox"]').toggleUi5Checkbox();

      cy.get('ui5-button').contains('Next').click(); // componentSelection → supportInfo
      cy.get('ui5-button').contains('Next').click(); // supportInfo → summarize
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(deleteOcmPayload).should('deep.equal', {
          name: existingMcp.metadata.name,
          namespace: existingMcp.metadata.namespace,
        });
      });
    });

    it('creates a not-previously-installed KRO service that gets newly selected', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useCreateKro: fakeUseCreateKro,
          useDeleteKro: fakeUseDeleteKro,
        },
        [
          notInstalledCrossplaneMock,
          notInstalledFluxMock,
          notInstalledLandscaperMock,
          notInstalledEsoMock,
          notInstalledOcmMock,
          notInstalledKroMock,
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();

      cy.get('[data-testid="service-kro-checkbox"]').should('not.have.attr', 'checked');
      cy.get('[data-testid="service-kro-checkbox"]').toggleUi5Checkbox();

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(deleteKroCalled).should('equal', false);
        cy.wrap(createKroPayload).should('not.be.null');
      });
    });

    it('updates (not creates) a previously installed KRO service that stays selected', () => {
      mountWizard(
        {
          isEditMode: true,
          initialData: existingMcp,
          useUpdateKro: fakeUseUpdateKro,
          useCreateKro: fakeUseCreateKroCalled,
        },
        [
          notInstalledCrossplaneMock,
          notInstalledFluxMock,
          notInstalledLandscaperMock,
          notInstalledEsoMock,
          notInstalledOcmMock,
          installedKroMock('v0.3.0'),
          notInstalledMetricsOperatorMock,
        ],
      );

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();

      // KRO comes back pre-selected because it was reported as installed.
      cy.get('[data-testid="service-kro-checkbox"]').should('have.attr', 'checked');

      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Next').click();
      cy.get('ui5-button').contains('Update').click();

      cy.then(() => {
        cy.wrap(createKroCalled).should('equal', false);
        cy.wrap(updateKroPayload).should('not.be.null');
        cy.wrap((updateKroPayload!.object as { spec: { version: string } }).spec.version).should('eq', 'v0.3.0');
      });
    });
  });
});
