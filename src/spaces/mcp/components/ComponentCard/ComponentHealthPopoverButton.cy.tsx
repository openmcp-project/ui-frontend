import TimeAgo from 'javascript-time-ago';
import en from 'javascript-time-ago/locale/en';

import { telemetry } from '../../../../lib/telemetry/telemetry.ts';
import { ComponentHealthPopoverButton, ComponentHealthPopoverButtonProps } from './ComponentHealthPopoverButton';

TimeAgo.addDefaultLocale(en);

describe('ComponentHealthPopoverButton', () => {
  const mount = (props: ComponentHealthPopoverButtonProps) => {
    cy.mount(<ComponentHealthPopoverButton {...props} />, {});
  };

  it('fires component.status-viewed telemetry once per open, not on close', () => {
    cy.stub(telemetry(), 'track').as('track');
    mount({ componentName: 'Crossplane', phase: 'Ready', conditions: [] });

    cy.get('[data-cy="health-toggle-button"]').click();
    cy.get('@track').should('have.been.calledOnceWith', {
      category: 'component',
      action: 'status-viewed',
      componentName: 'Crossplane',
    });

    // Use force because in the small Cypress viewport the popover clamps down and covers the button.
    cy.get('[data-cy="health-toggle-button"]').click({ force: true });
    cy.get('@track').should('have.been.calledOnce');
  });

  it('renders the warning visual for an unrecognized phase', () => {
    mount({ componentName: 'Crossplane', phase: 'SomeFuturePhase', conditions: [] });

    cy.contains('SomeFuturePhase').should('be.visible');
    cy.get('svg[data-name="sap-icon://question-mark"]').should('exist');
  });

  it('renders the warning visual instead of Ready when the status query errored', () => {
    mount({ componentName: 'Crossplane', phase: null, conditions: [], hasError: true });

    cy.contains('Ready').should('not.exist');
    cy.contains('Unknown').should('be.visible');
    cy.get('svg[data-name="sap-icon://question-mark"]').should('exist');
  });
});
