import '@ui5/webcomponents-cypress-commands';
import { defaultBranding, FrontendConfigContext } from '../../../context/FrontendConfigContext';
import { mockedFrontendConfig } from '../../../utils/testing';
import '../../../utils/i18n/i18n';
import { buildAuditLog, type AuditLogInput } from '../../../spaces/controlPlaneV2/auditLog/auditLog';
import { DEFAULT_AUDIT_POLICY } from '../../../spaces/controlPlaneV2/auditLog/defaultAuditPolicy';
import type { useSetupAuditLog } from '../../../spaces/controlPlaneV2/auditLog/useSetupAuditLog';
import { AuditLogWizard } from './AuditLogWizard';

const input: AuditLogInput = {
  serviceUrl: 'https://audit.example.com',
  tenantId: 'tenant-id',
  credentialsName: 'shared-secret',
  policyName: 'shared-policy',
  createCredentials: false,
  createPolicy: false,
  user: '',
  password: '',
  policy: DEFAULT_AUDIT_POLICY,
};

function fillConnection() {
  cy.get('[data-testid="audit-log-serviceUrl"]').typeIntoUi5Input(input.serviceUrl);
  cy.get('[data-testid="audit-log-tenantId"]').typeIntoUi5Input(input.tenantId);
  cy.get('[data-testid="audit-log-user"]').typeIntoUi5Input('audit-user');
  cy.get('[data-testid="audit-log-password"]').typeIntoUi5Input('private-password');
}

describe('AuditLogWizard', () => {
  function mountWizard(options: { existing?: boolean; failure?: boolean; loading?: boolean } = {}) {
    const setup = cy.stub().as('setup');
    if (options.failure) setup.rejects(new Error('Could not save BTPAuditLog'));
    else setup.resolves();
    const fakeHook: typeof useSetupAuditLog = () => ({ setup, isLoading: !!options.loading });
    cy.mount(
      <FrontendConfigContext.Provider
        value={{
          ...mockedFrontendConfig,
          branding: defaultBranding,
          feedbackUrl: null,
          featureToggles: { markMcpV1asDeprecated: false, enableHeadlamp: false, showLandscaperCard: false },
        }}
      >
        <AuditLogWizard
          name="my-cp"
          namespace="project-test--ws-default"
          existing={options.existing ? buildAuditLog(input, 'my-cp', 'project-test--ws-default') : undefined}
          useSetupAuditLog={fakeHook}
          onClose={cy.stub().as('close')}
          onSaved={cy.stub().as('saved')}
        />
      </FrontendConfigContext.Provider>,
    );
  }

  it('validates required connection fields before allowing next or skipping to review', () => {
    mountWizard();
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-serviceUrl"]').invoke('prop', 'valueState').should('equal', 'Negative');
    cy.contains('button', 'Review').click();
    cy.get('[data-testid="audit-log-preview"]').should('not.exist');
    cy.get('@setup').should('not.have.been.called');
  });

  it('creates a configuration using the default policy, keeps credentials out of review, and shows reconciliation feedback', () => {
    mountWizard();
    fillConnection();
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-policy"]').invoke('prop', 'value').should('equal', DEFAULT_AUDIT_POLICY);
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-preview"]')
      .should('contain.text', 'kind: BTPAuditLog')
      .and('contain.text', 'name: my-cp')
      .and('not.contain.text', 'private-password')
      .and('not.contain.text', 'audit-user');
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('@setup').should('have.been.calledOnce');
    cy.get('@saved').should('have.been.calledOnce');
    cy.get('[data-testid="audit-log-success"]').should('contain.text', 'reconcile');
  });

  it('preserves user values on back navigation', () => {
    mountWizard();
    fillConnection();
    cy.get('[data-testid="audit-log-next"]').click();
    cy.contains('ui5-button', 'Back').click();
    cy.get('[data-testid="audit-log-password"]').invoke('prop', 'value').should('equal', 'private-password');
  });

  it('reuses existing references in edit mode without asking for their credentials', () => {
    mountWizard({ existing: true });
    cy.get('[data-testid="audit-log-serviceUrl"]').invoke('prop', 'value').should('equal', input.serviceUrl);
    cy.get('[data-testid="audit-log-password"]').should('not.exist');
    cy.get('[data-testid="audit-log-createCredentials"]').invoke('prop', 'checked').should('equal', false);
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-policy"]').should('not.exist');
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('@setup').should(
      'have.been.calledWithMatch',
      { createCredentials: false, createPolicy: false, credentialsName: 'shared-secret', policyName: 'shared-policy' },
      'my-cp',
      'project-test--ws-default',
    );
  });

  it('keeps the wizard and values open after a failed save', () => {
    mountWizard({ existing: true, failure: true });
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-next"]').click();
    cy.get('[data-testid="audit-log-error"]').should('contain.text', 'Could not save BTPAuditLog');
    cy.get('[data-testid="audit-log-preview"]').should('exist');
    cy.get('@close').should('not.have.been.called');
    cy.get('@saved').should('not.have.been.called');
  });

  it('disables navigation and cancellation during saving', () => {
    mountWizard({ loading: true });
    cy.get('[data-testid="audit-log-next"]').invoke('prop', 'disabled').should('equal', true);
    cy.contains('ui5-button', 'Cancel').invoke('prop', 'disabled').should('equal', true);
  });

  it('confirms before discarding entered credentials', () => {
    mountWizard();
    fillConnection();
    cy.contains('ui5-button', 'Cancel').click();
    cy.get('@close').should('not.have.been.called');
    cy.get('[data-testid="confirm-discard-changes-button"]').click();
    cy.get('@close').should('have.been.calledOnce');
  });

  it('prevents Escape from closing a dirty wizard before discard is confirmed', () => {
    mountWizard();
    fillConnection();
    cy.get('[data-testid="audit-log-wizard"]').then(($element) => {
      const event = new CustomEvent('before-close', { bubbles: true, cancelable: true });
      $element[0].dispatchEvent(event);
      expect(event.defaultPrevented).to.equal(true);
    });
    cy.get('[data-testid="confirm-discard-changes-button"]').should('be.visible');
    cy.get('@close').should('not.have.been.called');
  });
});
