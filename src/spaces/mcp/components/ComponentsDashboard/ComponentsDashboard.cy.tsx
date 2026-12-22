import { FeatureToggleContext } from '../../../../context/FeatureToggleContext.tsx';
import { ComponentsDashboard, ComponentsDashboardProps } from './ComponentsDashboard.tsx';

describe('ComponentsDashboard', () => {
  const mount = (props?: Partial<ComponentsDashboardProps>, showLandscaperCard = false) => {
    const components = {} as unknown as ComponentsDashboardProps['components'];

    cy.mount(
      <FeatureToggleContext.Provider value={{ markMcpV1asDeprecated: false, showLandscaperCard }}>
        <ComponentsDashboard
          components={components}
          onInstallButtonClick={() => {}}
          onNavigateToMcpSection={() => {}}
          {...props}
        />
      </FeatureToggleContext.Provider>,
      {},
    );
  };

  it('renders all component cards with names, descriptions, and versions', () => {
    mount();

    cy.get('[data-cy="card-header"]').should('have.length', 4);

    cy.get('[data-cy="card-header"]')
      .eq(0)
      .should('contain.text', 'Crossplane')
      .and('contain.text', 'Compose cloud infrastructure');

    cy.get('[data-cy="card-header"]')
      .eq(1)
      .should('contain.text', 'Flux')
      .and('contain.text', 'Synchronize resources from Git repositories');

    cy.get('[data-cy="card-header"]')
      .eq(2)
      .should('contain.text', 'Kyverno')
      .and('contain.text', 'Enforce policies for secure and compliant resources');

    cy.get('[data-cy="card-header"]')
      .eq(3)
      .should('contain.text', 'External Secrets Operator')
      .and('contain.text', 'Manage credentials from your secret store');
  });

  it('renders the Landscaper card when the feature toggle is on', () => {
    mount(undefined, true);

    cy.get('[data-cy="card-header"]').should('have.length', 5);
    cy.get('[data-cy="card-header"]')
      .eq(2)
      .should('contain.text', 'Landscaper')
      .and('contain.text', 'Orchestrate cross-dependent deployments');
  });

  it('calls onInstallButtonClick when Install is clicked on each card', () => {
    mount({
      onInstallButtonClick: cy.stub().as('onInstall'),
    });

    cy.contains('[data-cy="component-card"]', 'Crossplane').within(() => {
      cy.contains('Install').click();
    });
    cy.contains('[data-cy="component-card"]', 'Flux').within(() => {
      cy.contains('Install').click();
    });
    cy.contains('[data-cy="component-card"]', 'Kyverno').within(() => {
      cy.contains('Install').click();
    });
    cy.contains('[data-cy="component-card"]', 'External Secrets Operator').within(() => {
      cy.contains('Install').click();
    });

    cy.get('@onInstall').should('have.callCount', 4);
  });
});
