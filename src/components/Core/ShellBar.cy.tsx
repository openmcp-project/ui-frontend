import '@ui5/webcomponents-cypress-commands';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { Routes } from '../../Routes.ts';
import {
  ShellBarMcpActionsProvider,
  useShellBarMcpActions,
  type McpActions,
} from '../../context/ShellBarMcpActionsContext.tsx';
import { ToastProvider } from '../../context/ToastContext.tsx';
import { ViewModeProvider } from '../../context/ViewModeContext.tsx';
import { YamlApplyContextProvider } from '../../context/YamlApplyContext.tsx';
import { useAuthOnboarding } from '../../spaces/onboarding/auth/AuthContextOnboarding.tsx';
import { clearRememberedProject, setRememberedProject } from '../../utils/rememberedProject.ts';
import { ShellBarComponent } from './ShellBar.tsx';
import { FrontendConfigContext, defaultBranding } from '../../context/FrontendConfigContext.tsx';
import { SplitterProvider } from '../Splitter/SplitterContext.tsx';
import type { EgressIpInfo } from '../../lib/egressIp.ts';

function McpActionsSetter({
  mcpName,
  onEditMcp,
  project,
  workspace,
  namespace,
  resourceType,
  mcpStatus,
  egressIp,
  controlPlaneV2Status,
}: {
  mcpName: string;
  onEditMcp?: () => void;
  project?: string;
  workspace?: string;
  namespace?: string;
  resourceType?: 'controlplanes' | 'managedcontrolplanes';
  mcpStatus?: { status?: string | null };
  egressIp?: EgressIpInfo;
  controlPlaneV2Status?: McpActions['controlPlaneV2Status'];
}) {
  const { setMcpActions } = useShellBarMcpActions();
  useEffect(() => {
    setMcpActions({
      mcpName,
      onEditMcp,
      project,
      workspace,
      namespace,
      resourceType,
      mcpStatus,
      egressIp,
      controlPlaneV2Status,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

describe('ShellBar', () => {
  let logoutCalled = false;

  const fakeUseAuthOnboarding: typeof useAuthOnboarding = () => ({
    user: { sub: 'test@example.com', email: 'test@example.com' },
    logout: async () => {
      logoutCalled = true;
    },
    isPending: false,
    isAuthenticated: true,
    error: null,
    login: () => {},
  });

  beforeEach(() => {
    logoutCalled = false;
  });

  const mountComponent = ({
    enableHeadlamp = true,
    mcpName,
    onEditMcp,
    project,
    workspace,
    namespace,
    resourceType,
    mcpStatus,
    egressIp,
    controlPlaneV2Status,
    branding = defaultBranding,
  }: {
    enableHeadlamp?: boolean;
    mcpName?: string;
    onEditMcp?: () => void;
    project?: string;
    workspace?: string;
    namespace?: string;
    resourceType?: 'controlplanes' | 'managedcontrolplanes';
    mcpStatus?: { status?: string | null };
    egressIp?: EgressIpInfo;
    controlPlaneV2Status?: McpActions['controlPlaneV2Status'];
    branding?: typeof defaultBranding;
  } = {}) => {
    const fakeConfig = {
      landscape: undefined,
      documentationBaseUrl: '',
      feedbackUrl: null,
      githubBaseUrl: '',
      mcp2DocsUrl: '',
      branding,
      featureToggles: {
        markMcpV1asDeprecated: false,
        enableHeadlamp,
        showLandscaperCard: false,
      },
    };
    cy.mount(
      <MemoryRouter>
        <FrontendConfigContext.Provider value={fakeConfig}>
          <ToastProvider>
            <ViewModeProvider>
              <YamlApplyContextProvider>
                <SplitterProvider>
                  <ShellBarMcpActionsProvider>
                    {mcpName && (
                      <McpActionsSetter
                        mcpName={mcpName}
                        project={project}
                        workspace={workspace}
                        namespace={namespace}
                        resourceType={resourceType}
                        mcpStatus={mcpStatus}
                        egressIp={egressIp}
                        controlPlaneV2Status={controlPlaneV2Status}
                        onEditMcp={onEditMcp}
                      />
                    )}
                    <ShellBarComponent useAuthOnboarding={fakeUseAuthOnboarding} />
                  </ShellBarMcpActionsProvider>
                </SplitterProvider>
              </YamlApplyContextProvider>
            </ViewModeProvider>
          </ToastProvider>
        </FrontendConfigContext.Provider>
      </MemoryRouter>,
    );
  };

  it('renders the ShellBar with title', () => {
    mountComponent();

    cy.get('ui5-shellbar').should('be.visible');
    cy.contains(defaultBranding.appName).should('be.visible');
  });

  it('navigates home when the logo is clicked', () => {
    mountComponent({
      branding: {
        ...defaultBranding,
        logo: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221%22 height=%221%22/%3E',
      },
    });

    cy.window().then((win) => {
      win.location.hash = '#/projects/some-project';
    });

    cy.get('ui5-shellbar').shadow().find('[data-ui5-stable="logo"]').click({ force: true });

    cy.window().its('location.hash').should('eq', `#${Routes.Home}`);
  });

  it('shows avatar with user initials', () => {
    mountComponent();

    cy.get('ui5-avatar').should('exist');
  });

  it('opens profile popover on avatar click', () => {
    mountComponent();

    cy.get('ui5-avatar').click();

    cy.get('[data-testid="profile-popover"]', { timeout: 5000 }).should('be.visible');
  });

  it('shows sign out option in profile menu', () => {
    mountComponent();

    cy.get('ui5-avatar').click();

    cy.get('[data-testid="profile-popover"]').within(() => {
      cy.contains('Sign Out').should('exist');
    });
  });

  it('calls logout when sign out is clicked', () => {
    mountComponent();

    cy.get('ui5-avatar').click();
    cy.contains('Sign Out').click({ force: true });

    cy.wrap(null).should(() => {
      expect(logoutCalled).to.equal(true);
    });
  });

  it('does not show clear remembered project when no project is stored', () => {
    cy.wrap(null).then(() => clearRememberedProject());
    mountComponent();

    cy.get('ui5-avatar').click();
    cy.get('[data-testid="profile-popover"]').within(() => {
      cy.contains('Clear remembered project').should('not.exist');
    });
  });

  it('shows clear remembered project when a project is stored', () => {
    cy.wrap(null).then(() => setRememberedProject('my-project'));
    mountComponent();

    cy.get('ui5-avatar').click();
    cy.get('[data-testid="profile-popover"]').within(() => {
      cy.contains('Clear remembered project').should('exist');
    });

    cy.wrap(null).then(() => clearRememberedProject());
  });

  it('clears remembered project when clear item is clicked', () => {
    cy.wrap(null).then(() => setRememberedProject('my-project'));
    mountComponent();

    cy.get('ui5-avatar').click();
    cy.contains('Clear remembered project').click({ force: true });

    cy.wrap(null).should(() => {
      expect(localStorage.getItem('rememberedProject')).to.equal(null);
    });
  });

  it('shows an edit button in the control plane info popover header when onEditMcp is set', () => {
    mountComponent({ mcpName: 'my-control-plane', onEditMcp: () => {} });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="info-popover"]').contains('my-control-plane').should('be.visible');
    cy.get('[data-testid="info-popover"]').find('button[data-icon="edit"]').should('exist');
  });

  it('does not show an edit button in the info popover when onEditMcp is not set', () => {
    mountComponent({ mcpName: 'my-control-plane' });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="info-popover"]').contains('my-control-plane').should('be.visible');
    cy.get('[data-testid="info-popover"]').find('button[data-icon="edit"]').should('not.exist');
  });

  it('calls onEditMcp and closes the popover when the edit button is clicked', () => {
    let editCalled = false;
    mountComponent({
      mcpName: 'my-control-plane',
      onEditMcp: () => {
        editCalled = true;
      },
    });

    cy.get('button[data-icon="information"]').click({ force: true });
    cy.get('[data-testid="info-popover"]').find('button[data-icon="edit"]').click({ force: true });

    cy.wrap(null).should(() => {
      expect(editCalled).to.equal(true);
    });
    cy.get('[data-testid="info-popover"]').should('not.exist');
  });

  it('shows the status badge in the ShellBar when mcpName, mcpStatus, project and workspace are set', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      project: 'my-project',
      workspace: 'my-workspace',
      mcpStatus: { status: 'Ready' },
    });

    cy.get('button[data-icon="information"]').should('be.visible');
    cy.get('[data-testid="mcp-health-button"]').should('exist');
  });

  it('does not show the status badge when project/workspace are missing', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      mcpStatus: { status: 'Ready' },
    });

    cy.get('[data-testid="mcp-health-button"]').should('not.exist');
  });

  it('shows the aggregated status button when controlPlaneV2Status, project and workspace are set', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      project: 'my-project',
      workspace: 'my-workspace',
      controlPlaneV2Status: { phase: 'Ready' },
    });

    cy.get('button[data-icon="information"]').should('be.visible');
    cy.get('[data-testid="mcp-health-button"]').should('exist');
  });

  it('does not show the aggregated status button when controlPlaneV2Status is set but project/workspace are missing', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      controlPlaneV2Status: { phase: 'Ready' },
    });

    cy.get('[data-testid="mcp-health-button"]').should('not.exist');
  });

  it('shows the YAML button in the popover header and the edit button in the footer when resourceType is set', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      namespace: 'project-my-project--ws-my-workspace',
      resourceType: 'controlplanes',
      onEditMcp: () => {},
    });

    cy.get('button[data-icon="information"]').click({ force: true });

    // YAML stays in the header; Edit moved to the footer bar.
    cy.get('[data-testid="info-popover"]').find('button[aria-label="View resource"]').should('exist');
    cy.get('[data-testid="info-popover"]').find('button[data-icon="edit"]').should('exist');
    cy.get('[data-testid="info-popover"]')
      .find('button[aria-label="View resource"][data-icon="edit"]')
      .should('not.exist');
  });

  it('does not show a YAML button in the info popover when resourceType is not set', () => {
    mountComponent({ mcpName: 'my-control-plane', onEditMcp: () => {} });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="info-popover"]').find('button[aria-label="View resource"]').should('not.exist');
  });

  it('closes the info popover and does not throw when the YAML button is clicked', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      namespace: 'project-my-project--ws-my-workspace',
      resourceType: 'controlplanes',
      onEditMcp: () => {},
    });

    cy.get('button[data-icon="information"]').click({ force: true });
    cy.get('[data-testid="info-popover"]').find('button[aria-label="View resource"]').click({ force: true });

    cy.get('[data-testid="info-popover"]').should('not.exist');
  });

  it('shows the ControlPlane kind in the info popover for a v2 control plane', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      resourceType: 'controlplanes',
    });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="control-plane-kind"]').should('contain.text', 'ControlPlane');
    cy.get('[data-testid="control-plane-kind-deprecated"]').should('not.exist');
  });

  it('shows the ManagedControlPlane kind with a deprecated badge for a v1 control plane', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      resourceType: 'managedcontrolplanes',
    });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="control-plane-kind"]').should('contain.text', 'ManagedControlPlane');
    cy.get('[data-testid="control-plane-kind-deprecated"]').should('contain.text', 'Deprecated');
  });

  it('does not show the kind row when resourceType is not set', () => {
    mountComponent({ mcpName: 'my-control-plane' });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="info-popover"]').contains('my-control-plane').should('be.visible');
    cy.get('[data-testid="control-plane-kind"]').should('not.exist');
  });

  it('shows the static egress IP in the info popover when reserved', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      egressIp: { enabled: true, ready: true, ip: '34.90.123.45' },
    });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="info-popover"]').contains('Static Egress IP').should('be.visible');
    cy.get('[data-testid="egress-ip-value"]').should('contain.text', '34.90.123.45');
  });

  it('shows a pending state in the info popover while the egress IP is not ready', () => {
    mountComponent({
      mcpName: 'my-control-plane',
      egressIp: { enabled: true, ready: false, reason: 'ClusterNotReady' },
    });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="egress-ip-pending"]').should('contain.text', 'ClusterNotReady');
    cy.get('[data-testid="egress-ip-value"]').should('not.exist');
  });

  it('does not show the static egress IP row when the feature is not enabled', () => {
    mountComponent({ mcpName: 'my-control-plane' });

    cy.get('button[data-icon="information"]').click({ force: true });

    cy.get('[data-testid="info-popover"]').contains('my-control-plane').should('be.visible');
    cy.get('[data-testid="info-popover"]').contains('Static Egress IP').should('not.exist');
  });
});
