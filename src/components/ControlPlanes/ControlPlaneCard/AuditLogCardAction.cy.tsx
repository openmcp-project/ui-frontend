import { SWRConfig } from 'swr';
import { defaultBranding, FrontendConfigContext } from '../../../context/FrontendConfigContext';
import { APIError } from '../../../lib/api/error';
import type { BTPAuditLog } from '../../../spaces/controlPlaneV2/auditLog/auditLog';
import type { useAuditLogs } from '../../../spaces/controlPlaneV2/auditLog/useAuditLogs';
import { mockedFrontendConfig } from '../../../utils/testing';
import '../../../utils/i18n/i18n';
import { AuditLogCardAction } from './AuditLogCardAction';

const existing: BTPAuditLog = {
  apiVersion: 'auditlog.gardener.platformservices.open-control-plane.io/v1alpha1',
  kind: 'BTPAuditLog',
  metadata: { name: 'my-cp', namespace: 'project-test--ws-default' },
  spec: {
    serviceUrl: 'https://audit.example.com',
    tenantId: 'tenant-id',
    credentialsRef: { name: 'shared-secret' },
    auditPolicyRef: { name: 'shared-policy' },
  },
};

describe('AuditLogCardAction', () => {
  function mountAction(
    options: { items?: BTPAuditLog[]; loading?: boolean; error?: APIError; disabled?: boolean } = {},
  ) {
    const fakeHook: typeof useAuditLogs = () => ({
      data: { items: options.items ?? [] },
      error: options.error,
      isLoading: !!options.loading,
      isValidating: false,
    });
    cy.mount(
      <FrontendConfigContext.Provider
        value={{
          ...mockedFrontendConfig,
          branding: defaultBranding,
          feedbackUrl: null,
          featureToggles: { markMcpV1asDeprecated: false, enableHeadlamp: false, showLandscaperCard: false },
        }}
      >
        <SWRConfig value={{ provider: () => new Map() }}>
          <AuditLogCardAction
            name="my-cp"
            namespace="project-test--ws-default"
            disabled={options.disabled}
            useAuditLogs={fakeHook}
          />
        </SWRConfig>
      </FrontendConfigContext.Provider>,
    );
  }

  it('offers setup and opens the wizard when not configured', () => {
    mountAction();
    cy.get('[data-testid="audit-log-card-action"]')
      .should('have.text', '')
      .invoke('prop', 'tooltip')
      .should('equal', 'Add Audit Log');
    cy.get('[data-testid="audit-log-card-action"]').invoke('prop', 'icon').should('equal', 'shelf');
    cy.get('[data-testid="audit-log-card-action"]').click();
    cy.get('[data-testid="audit-log-wizard"]').should('be.visible');
  });

  it('does not claim readiness just because a resource exists', () => {
    mountAction({ items: [existing] });
    cy.get('[data-testid="audit-log-card-action"]')
      .invoke('prop', 'accessibleName')
      .should('equal', 'Audit Log configured');
    cy.get('[data-testid="audit-log-card-action"]').invoke('prop', 'tooltip').should('equal', 'Configure Audit Log');
    cy.get('[data-testid="audit-log-card-action"]').click();
    cy.get('[data-testid="audit-log-serviceUrl"]').invoke('prop', 'value').should('equal', existing.spec.serviceUrl);
  });

  it('shows readiness only when the controller reports it', () => {
    mountAction({ items: [{ ...existing, status: { conditions: [{ type: 'Ready', status: 'True' }] } }] });
    cy.get('[data-testid="audit-log-card-action"]').invoke('prop', 'accessibleName').should('equal', 'Audit Log ready');
  });

  it('does not offer creation on a failed status fetch', () => {
    mountAction({ error: new APIError('Forbidden', 403) });
    cy.get('[data-testid="audit-log-card-action"]')
      .invoke('prop', 'tooltip')
      .should('equal', 'Audit Log status unavailable');
    cy.get('[data-testid="audit-log-card-action"]').invoke('prop', 'disabled').should('equal', true);
  });

  it('disables setup while loading', () => {
    mountAction({ loading: true });
    cy.get('[data-testid="audit-log-card-action"]').invoke('prop', 'disabled').should('equal', true);
  });

  it('disables setup for a deleting control plane', () => {
    mountAction({ disabled: true });
    cy.get('[data-testid="audit-log-card-action"]').invoke('prop', 'disabled').should('equal', true);
  });
});
