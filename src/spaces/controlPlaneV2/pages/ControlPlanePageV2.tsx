import '@ui5/webcomponents-fiori/dist/illustrations/SimpleBalloon';
import '@ui5/webcomponents-fiori/dist/illustrations/SimpleError';
import {
  ObjectPage,
  ObjectPageHeader,
  ObjectPageSection,
  ObjectPageSubSection,
  ObjectPageTitle,
} from '@ui5/webcomponents-react';
import { MessageStrip } from '../../../components/Ui/MessageStrip';
import { generatePath, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import CopyKubeconfigButton from '../../../components/ControlPlanes/CopyKubeconfigButton.tsx';
import styles from './ControlPlanePageV2.module.css';
// throws error sometimes if not imported
import '@ui5/webcomponents-fiori/dist/illustrations/BeforeSearch';
import { useTranslation } from 'react-i18next';
import { BreadcrumbFeedbackHeader } from '../../../components/Core/BreadcrumbFeedbackHeader.tsx';
import IllustratedError from '../../../components/Shared/IllustratedError.tsx';

import { NotFoundBanner } from '../../../components/Ui/NotFoundBanner/NotFoundBanner.tsx';
import { YamlViewButton } from '../../../components/Yaml/YamlViewButton.tsx';
import { isNotFoundError } from '../../../lib/api/error.ts';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ControlPlaneStatusPopoverButton } from '../../../components/ControlPlane/ControlPlaneStatusPopoverButton.tsx';
import type { ServicePhases } from '../../../components/ControlPlane/controlPlaneHealth.ts';
import { useMcpV2ComponentsListQuery } from '../components/Kpi/useMcpV2ComponentsListQuery.ts';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle.ts';

import { McpMembersAvatarView } from '../../../components/ControlPlanes/McpMembersAvatarView/McpMembersAvatarView.tsx';
import { McpSupportInfoTag } from '../../../components/ControlPlanes/ControlPlaneCard/McpSupportInfoTag.tsx';
import { extractSupportInfo } from '../../../lib/supportInfo.ts';
import { EgressIpInfo, extractEgressIpInfo } from '../../../lib/egressIp.ts';
import { useInheritedSupportInfo as _useInheritedSupportInfo } from '../../onboarding/hooks/useInheritedSupportInfo.ts';
import { Center } from '../../../components/Ui/Center/Center.tsx';
import { ControlPlanePageMenu } from '../../../components/ControlPlanes/ControlPlanePageMenu.tsx';
import { WizardStepType } from '../../../components/Wizards/CreateControlPlaneV2/CreateControlPlaneV2WizardContainer.tsx';
import { EditControlPlaneV2WizardDataLoader } from '../../../components/Wizards/CreateControlPlaneV2/EditControlPlaneV2WizardDataLoader.tsx';
import { DISPLAY_NAME_ANNOTATION } from '../../../lib/api/types/shared/keyNames.ts';
import { McpContextProvider, WithinManagedControlPlane, useMcp } from '../../../lib/shared/McpContext.tsx';
import { useControlPlaneV2Query } from '../../onboarding/hooks/controlPlaneV2/useControlPlaneV2Query.ts';
import { useClusterRoles } from '../hooks/useClusterRoles.ts';
import { flattenOidcRoleBindings, MemberRoleBinding } from '../helpers/flattenOidcRoleBindings.ts';
import { ControlPlaneCondition, ReadyStatus } from '../../onboarding/types/ControlPlane.ts';

import { GitRepositories } from '../../../components/ControlPlane/GitRepositories.tsx';
import { Kustomizations } from '../../../components/ControlPlane/Kustomizations.tsx';
import { Landscapers } from '../../../components/ControlPlane/Landscapers.tsx';
import { ManagedResources } from '../../../components/ControlPlane/ManagedResources.tsx';
import { McpConfigMaps } from '../../../components/ControlPlane/McpConfigMaps.tsx';
import { McpSecrets } from '../../../components/ControlPlane/McpSecrets.tsx';
import { Providers } from '../../../components/ControlPlane/Providers.tsx';
import { ProvidersConfig } from '../../../components/ControlPlane/ProvidersConfig.tsx';
import Graph from '../../../components/Graphs/Graph.tsx';
import { AuthProviderMcp } from '../../mcp/auth/AuthContextMcp.tsx';
import { ManagedControlPlaneAuthorization } from '../../mcp/authorization/ManagedControlPlaneAuthorization.tsx';
import { ComponentsDashboardV2 } from '../../mcp/components/ComponentsDashboard/ComponentsDashboardV2.tsx';
import { useCrossplaneQuery } from '../components/Kpi/useCrossplaneQuery.ts';
import { useEsoQuery } from '../components/Kpi/useEsoQuery.ts';
import { useFluxQuery } from '../components/Kpi/useFluxQuery.ts';
import { useLandscaperQuery } from '../components/Kpi/useLandscaperQuery.ts';
import { useOcmQuery } from '../components/Kpi/useOcmQuery.ts';
import { useKroQuery } from '../components/Kpi/useKroQuery.ts';
import { useMetricsOperatorQuery } from '../components/Kpi/useMetricsOperatorQuery.ts';
import { McpHeader } from '../../mcp/components/McpHeader/McpHeader.tsx';
import IllustrationMessageType from '@ui5/webcomponents-fiori/dist/types/IllustrationMessageType.js';
import { IllustratedBanner } from '../../../components/Ui/IllustratedBanner/IllustratedBanner.tsx';
import { useFrontendConfig } from '../../../context/FrontendConfigContext.tsx';
import { useViewMode } from '../../../context/ViewModeContext.tsx';
import { useShellBarMcpActions } from '../../../context/ShellBarMcpActionsContext.tsx';
import { registerKubeconfigWithBff } from '../../mcp/pages/headlampKubeconfig.ts';
import { Routes, SearchParams } from '../../../Routes.ts';
import { CrossplaneInstallDialog } from '../../mcp/components/CrossplaneInstallDialog/CrossplaneInstallDialog.tsx';
import { ComponentInstallDialog } from '../../mcp/components/ComponentInstallDialog/ComponentInstallDialog.tsx';
import { useCreateFlux } from '../../mcp/hooks/useCreateFlux.ts';
import { useUpdateFlux } from '../../mcp/hooks/useUpdateFlux.ts';
import { useCreateEso } from '../../mcp/hooks/useCreateEso.ts';
import { useUpdateEso } from '../../mcp/hooks/useUpdateEso.ts';
import { useCreateLandscaper } from '../../mcp/hooks/useCreateLandscaper.ts';
import { useUpdateLandscaper } from '../../mcp/hooks/useUpdateLandscaper.ts';
import { useCrossplaneYamlQuery } from '../../mcp/hooks/useCrossplaneYamlQuery.ts';
import { useFluxYamlQuery } from '../../mcp/hooks/useFluxYamlQuery.ts';
import { useEsoYamlQuery } from '../../mcp/hooks/useEsoYamlQuery.ts';
import { useOcmYamlQuery } from '../../mcp/hooks/useOcmYamlQuery.ts';
import { useKroYamlQuery } from '../../mcp/hooks/useKroYamlQuery.ts';
import { useLandscaperYamlQuery } from '../../mcp/hooks/useLandscaperYamlQuery.ts';
import { useComponentCardStatus } from '../../mcp/hooks/useComponentCardStatus.ts';
import { McpDragDropRegistrar } from '../../../components/ControlPlane/McpDragDropRegistrar.tsx';
import { BusyIndicator } from '../../../components/Ui/BusyIndicator';
import { FlexBox } from '../../../components/Ui/FlexBox';
import { Text } from '../../../components/Ui/Text';

type InstallTarget = 'crossplane' | 'flux' | 'eso' | 'landscaper' | null;

function OpenSourceHeadlamp({
  projectName,
  workspaceName,
  controlPlaneName,
  mcpCreationTimestamp,
  mcpCreatedBy,
  mcpPhase,
  mcpConditions,
  mcpDeletionTimestamp,
  egressIp,
  roleBindings,
  onEditMcp,
}: {
  projectName: string;
  workspaceName: string;
  controlPlaneName: string;
  mcpCreationTimestamp?: string;
  mcpCreatedBy?: string;
  mcpPhase?: string | null;
  mcpConditions?: ControlPlaneCondition[] | null;
  mcpDeletionTimestamp?: string | null;
  egressIp?: EgressIpInfo;
  roleBindings?: MemberRoleBinding[];
  onEditMcp: () => void;
}) {
  const mcp = useMcp();
  const { setMcpActions, clearMcpActions } = useShellBarMcpActions();
  // Runs inside the control-plane session, so the ShellBar popover (which is outside it) can mark
  // roles that do not exist. Handed over through setMcpActions.
  const clusterRolesLookup = useClusterRoles();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { documentationBaseUrl } = useFrontendConfig();
  const [searchParams, setSearchParams] = useSearchParams();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const clusterAlias = `${mcp.project}--${mcp.workspace}--${mcp.name}`;
  const baseSrcPrefix = `/api/headlamp/c/${encodeURIComponent(clusterAlias)}`;

  const rawInitialPath = searchParams.get(SearchParams.HeadlampPath) ?? '';
  const sanitisedInitialPath = rawInitialPath.startsWith(baseSrcPrefix)
    ? rawInitialPath.slice(baseSrcPrefix.length) || '/'
    : rawInitialPath;

  const backPath = generatePath(Routes.Project, { projectName });
  const [iframeSrc, setIframeSrc] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [headlampPath, setHeadlampPath] = useState<string>(sanitisedInitialPath);
  const isUnsupportedPath = headlampPath.includes('/settings') || headlampPath.includes('/plugins');
  const [installTarget, setInstallTarget] = useState<InstallTarget>(null);
  const mcpName = mcp.name;
  const mcpNamespace = `project-${mcp.project}--ws-${mcp.workspace}`;

  // status.phase lives on GraphQL-only CRs the plugin can't reach; fetch here and
  // push to the iframe. Query unconditionally — an absent CR just yields phase null.
  const crossplaneYaml = useCrossplaneYamlQuery(mcpName, mcpNamespace);
  const fluxYaml = useFluxYamlQuery(mcpName, mcpNamespace);
  const esoYaml = useEsoYamlQuery(mcpName, mcpNamespace);
  const ocmYaml = useOcmYamlQuery(mcpName, mcpNamespace);
  const kroYaml = useKroYamlQuery(mcpName, mcpNamespace);
  const landscaperYaml = useLandscaperYamlQuery(mcpName, mcpNamespace);
  const { status: crossplaneStatus } = useComponentCardStatus(true, crossplaneYaml);
  const { status: fluxStatus } = useComponentCardStatus(true, fluxYaml);
  const { status: esoStatus } = useComponentCardStatus(true, esoYaml);
  const { status: ocmStatus } = useComponentCardStatus(true, ocmYaml);
  const { status: kroStatus } = useComponentCardStatus(true, kroYaml);
  const { status: landscaperStatus } = useComponentCardStatus(true, landscaperYaml);
  const crossplanePhase = crossplaneStatus.kind === 'installed' ? crossplaneStatus.phase : null;
  const fluxPhase = fluxStatus.kind === 'installed' ? fluxStatus.phase : null;
  const esoPhase = esoStatus.kind === 'installed' ? esoStatus.phase : null;
  const ocmPhase = ocmStatus.kind === 'installed' ? ocmStatus.phase : null;
  const kroPhase = kroStatus.kind === 'installed' ? kroStatus.phase : null;
  const landscaperPhase = landscaperStatus.kind === 'installed' ? landscaperStatus.phase : null;

  // Optimistic 'Initializing' shown right after a successful install, before the real
  // phase is fetched. A real (non-null) phase supersedes it via the `??` fallback below.
  const [optimistic, setOptimistic] = useState<Record<string, string | null>>({});
  const effectivePhases: Record<string, string | null> = {
    crossplane: crossplanePhase ?? optimistic.crossplane ?? null,
    flux: fluxPhase ?? optimistic.flux ?? null,
    externalSecretsOperator: esoPhase ?? optimistic.externalSecretsOperator ?? null,
    ocm: ocmPhase ?? null,
    kro: kroPhase ?? null,
    landscaper: landscaperPhase ?? optimistic.landscaper ?? null,
  };

  const markInitializing = useCallback((component: InstallTarget) => {
    if (!component) return;
    const key = component === 'eso' ? 'externalSecretsOperator' : component;
    setOptimistic((prev) => ({ ...prev, [key]: 'Initializing' }));
  }, []);

  // Kept in a ref (updated in an effect, not during render) so pushStatuses stays stable.
  const statusesRef = useRef<Record<string, string | null>>({});
  useEffect(() => {
    statusesRef.current = {
      crossplane: effectivePhases.crossplane,
      flux: effectivePhases.flux,
      externalSecretsOperator: effectivePhases.externalSecretsOperator,
      ocm: effectivePhases.ocm,
      kro: effectivePhases.kro,
      landscaper: effectivePhases.landscaper,
    };
  }, [
    effectivePhases.crossplane,
    effectivePhases.flux,
    effectivePhases.externalSecretsOperator,
    effectivePhases.ocm,
    effectivePhases.kro,
    effectivePhases.landscaper,
  ]);
  const pushStatuses = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return; // iframe not ready — the plugin's handshake will re-trigger this
    win.postMessage(
      { source: 'ocp-host', action: 'componentStatus', statuses: statusesRef.current },
      window.location.origin,
    );
  }, []);

  const services = useMemo<ServicePhases>(() => {
    const phases: [keyof ServicePhases, string | null][] = [
      ['crossplane', effectivePhases.crossplane],
      ['flux', effectivePhases.flux],
      ['externalSecretsOperator', effectivePhases.externalSecretsOperator],
      ['ocm', effectivePhases.ocm],
      ['kro', effectivePhases.kro],
      ['landscaper', effectivePhases.landscaper],
    ];
    return Object.fromEntries(phases.filter(([, phase]) => phase !== null).map(([key, phase]) => [key, { phase }]));
  }, [
    effectivePhases.crossplane,
    effectivePhases.flux,
    effectivePhases.externalSecretsOperator,
    effectivePhases.ocm,
    effectivePhases.kro,
    effectivePhases.landscaper,
  ]);

  useEffect(() => {
    setMcpActions({
      kubeconfig: mcp.kubeconfig,
      mcpName: mcp.name,
      roleBindings,
      project: projectName,
      workspace: workspaceName,
      namespace: mcpNamespace,
      resourceType: 'controlplanes',
      existingClusterRoles: clusterRolesLookup.state === 'ready' ? clusterRolesLookup.all : undefined,
      navigateBack: () => navigate(backPath),
      mcpCreationTimestamp,
      mcpCreatedBy,
      controlPlaneV2Status: {
        phase: mcpPhase,
        conditions: mcpConditions,
        deletionTimestamp: mcpDeletionTimestamp,
        services,
      },
      egressIp,
      onEditMcp,
    });
    return () => {
      clearMcpActions();
    };
  }, [
    mcp.kubeconfig,
    mcp.name,
    roleBindings,
    clusterRolesLookup.state,
    clusterRolesLookup.all,
    projectName,
    workspaceName,
    mcpNamespace,
    backPath,
    navigate,
    setMcpActions,
    clearMcpActions,
    mcpCreationTimestamp,
    mcpCreatedBy,
    mcpPhase,
    mcpConditions,
    mcpDeletionTimestamp,
    services,
    egressIp,
    onEditMcp,
  ]);

  useEffect(() => {
    if (!mcp.kubeconfig) return;
    const controller = new AbortController();
    const baseSrc = `/api/headlamp/c/${encodeURIComponent(clusterAlias)}`;
    registerKubeconfigWithBff(mcp.kubeconfig, clusterAlias, controller.signal)
      .then(() => {
        if (!controller.signal.aborted)
          setIframeSrc(sanitisedInitialPath ? `${baseSrc}${sanitisedInitialPath}` : `${baseSrc}/ocp/overview`);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(true);
        else if (err instanceof Error && err.name !== 'AbortError') setError(true);
      });
    return () => {
      controller.abort();
      setIframeSrc(null);
      setError(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mcp.kubeconfig, clusterAlias]);

  useEffect(() => {
    if (!iframeSrc) return;
    const intervalId = setInterval(() => {
      try {
        const fullPathname = iframeRef.current?.contentWindow?.location?.pathname ?? '';
        if (!fullPathname) return;
        const internalPath = fullPathname.startsWith(baseSrcPrefix)
          ? fullPathname.slice(baseSrcPrefix.length) || '/'
          : fullPathname;
        if (internalPath !== headlampPath) {
          setHeadlampPath(internalPath);
          setSearchParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.set(SearchParams.HeadlampPath, internalPath);
              return next;
            },
            { replace: true },
          );
        }
      } catch {
        // cross-origin access blocked — ignore
      }
    }, 1000);
    return () => {
      clearInterval(intervalId);
    };
  }, [iframeSrc, headlampPath, baseSrcPrefix, setSearchParams]);

  // The embedded Headlamp plugin cannot install a component itself; it posts a
  // message asking us to open the matching V2 install dialog. It also announces
  // itself (statusHandshake) so we can push the current component status snapshot.
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.source !== 'ocp-headlamp-plugin') return;

      if (data.action === 'statusHandshake') {
        pushStatuses();
        return;
      }

      if (data.action === 'openInstallWizard') {
        const map: Record<string, InstallTarget> = {
          crossplane: 'crossplane',
          flux: 'flux',
          externalSecretsOperator: 'eso',
          landscaper: 'landscaper',
        };
        const target = map[data.component as string];
        if (target) setInstallTarget(target);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [pushStatuses]);

  // Push status to the iframe whenever an effective phase changes (real or optimistic).
  useEffect(() => {
    pushStatuses();
  }, [effectivePhases.crossplane, effectivePhases.flux, effectivePhases.externalSecretsOperator, pushStatuses]);

  // Install dialogs are always mounted (visibility driven by `open`) so they
  // survive the loading/error early returns below.
  const installDialogs = (
    <>
      <CrossplaneInstallDialog
        open={installTarget === 'crossplane'}
        mcpName={mcpName}
        mcpNamespace={mcpNamespace}
        mode="install"
        onClose={() => setInstallTarget(null)}
        onSuccess={(mode) => mode === 'install' && markInitializing('crossplane')}
      />
      <ComponentInstallDialog
        open={installTarget === 'flux'}
        mcpName={mcpName}
        mcpNamespace={mcpNamespace}
        componentName="Flux"
        serviceName="flux"
        mode="install"
        useCreateMutation={useCreateFlux}
        useUpdateMutation={useUpdateFlux}
        onClose={() => setInstallTarget(null)}
        onSuccess={(mode) => mode === 'install' && markInitializing('flux')}
      />
      <ComponentInstallDialog
        open={installTarget === 'eso'}
        mcpName={mcpName}
        mcpNamespace={mcpNamespace}
        componentName="External Secrets Operator"
        serviceName="external-secrets-operator"
        mode="install"
        useCreateMutation={useCreateEso}
        useUpdateMutation={useUpdateEso}
        onClose={() => setInstallTarget(null)}
        onSuccess={(mode) => mode === 'install' && markInitializing('eso')}
      />
      <ComponentInstallDialog
        open={installTarget === 'landscaper'}
        mcpName={mcpName}
        mcpNamespace={mcpNamespace}
        componentName="Landscaper"
        serviceName="landscaper"
        mode="install"
        useCreateMutation={useCreateLandscaper}
        useUpdateMutation={useUpdateLandscaper}
        onClose={() => setInstallTarget(null)}
        onSuccess={(mode) => mode === 'install' && markInitializing('landscaper')}
      />
    </>
  );

  let body: ReactNode;
  if (error) {
    body = (
      <IllustratedBanner
        illustrationName={IllustrationMessageType.SimpleError}
        title={t('McpPage.headlampUnavailableTitle')}
        subtitle={t('McpPage.headlampUnavailableSubtitle')}
        help={{ link: `${documentationBaseUrl}/docs/help`, buttonText: t('McpPage.headlampGetSupport') }}
      />
    );
  } else if (!iframeSrc) {
    body = null;
  } else {
    body = (
      <div style={{ position: 'relative', width: '100%', height: 'calc(100vh - 3rem)' }}>
        {isUnsupportedPath && (
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, padding: '0.5rem' }}>
            <MessageStrip design="Information" hideCloseButton>
              {t('McpPage.headlampUnsupportedPlugin')}
            </MessageStrip>
          </div>
        )}
        <iframe
          ref={iframeRef}
          key={iframeSrc}
          src={iframeSrc}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          title={`${t('McpPage.headlampTitle')} — ${projectName}/${workspaceName}/${controlPlaneName}`}
        />
      </div>
    );
  }

  return (
    <>
      {body}
      {installDialogs}
    </>
  );
}

function LegacyModeShellBarSync({
  controlPlaneName,
  projectName,
  workspaceName,
  namespace,
  egressIp,
  mcpStatus,
  onEditMcp,
}: {
  controlPlaneName: string;
  projectName: string;
  workspaceName: string;
  namespace?: string;
  egressIp?: EgressIpInfo;
  mcpStatus?: { status?: string | null; phase?: string | null; conditions?: ControlPlaneCondition[] | null } | null;
  onEditMcp: () => void;
}) {
  const { setMcpActions, clearMcpActions } = useShellBarMcpActions();
  useEffect(() => {
    setMcpActions({
      mcpName: controlPlaneName,
      project: projectName,
      workspace: workspaceName,
      namespace,
      resourceType: 'controlplanes',
      egressIp,
      mcpStatus,
      onEditMcp,
    });
    return () => {
      clearMcpActions();
    };
  }, [
    controlPlaneName,
    projectName,
    workspaceName,
    namespace,
    egressIp,
    mcpStatus,
    onEditMcp,
    setMcpActions,
    clearMcpActions,
  ]);
  return null;
}

const MCP_PAGE_SECTIONS = ['overview', 'crossplane', 'flux', 'landscaper'] as const;
export type McpPageSectionId = (typeof MCP_PAGE_SECTIONS)[number];

interface Props {
  useInheritedSupportInfo?: typeof _useInheritedSupportInfo;
}

export default function ControlPlanePageV2({ useInheritedSupportInfo = _useInheritedSupportInfo }: Props) {
  const { projectName, workspaceName, controlPlaneName } = useParams();
  const namespace = projectName && workspaceName ? `project-${projectName}--ws-${workspaceName}` : undefined;
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const { mode, setMode } = useViewMode();
  const [isEditManagedControlPlaneWizardOpen, setIsEditManagedControlPlaneWizardOpen] = useState(false);
  const [editManagedControlPlaneWizardSection, setEditManagedControlPlaneWizardSection] = useState<
    undefined | WizardStepType
  >(undefined);
  const selectedSectionId = useMemo(() => {
    const tab = searchParams.get('tab');
    if (tab && MCP_PAGE_SECTIONS.includes(tab as McpPageSectionId)) {
      return tab as McpPageSectionId;
    }
    return 'overview' as McpPageSectionId;
  }, [searchParams]);

  // Sync ?view param with mode: read on mount to restore shared deeplinks, write on change.
  useEffect(() => {
    const viewParam = searchParams.get(SearchParams.View);
    if (viewParam === 'open-source') setMode('open-source');
    else if (viewParam === 'beginner') setMode('beginner');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (mode === 'open-source') {
          next.set(SearchParams.View, 'open-source');
        } else {
          next.delete(SearchParams.View);
        }
        return next;
      },
      { replace: true },
    );
  }, [mode, setSearchParams]);
  const { data: mcp, isPending: isLoading, error } = useControlPlaneV2Query(controlPlaneName, namespace);
  const resolvedSupportInfo = useInheritedSupportInfo(
    extractSupportInfo(mcp?.metadata?.annotations as Record<string, string> | undefined),
    { projectName, workspaceName },
  );
  const { crossplaneData, isLoading: isLoadingCrossplane } = useCrossplaneQuery(controlPlaneName, namespace);
  const { fluxData, isLoading: isLoadingFlux } = useFluxQuery(controlPlaneName, namespace);
  const { landscaperData, isLoading: isLoadingLandscaper } = useLandscaperQuery(controlPlaneName, namespace);
  const { esoData, isLoading: isLoadingEso } = useEsoQuery(controlPlaneName, namespace);
  const { ocmData } = useOcmQuery(controlPlaneName, namespace);
  const { kroData } = useKroQuery(controlPlaneName, namespace);
  const { metricsOperatorData } = useMetricsOperatorQuery(controlPlaneName, namespace);
  const { componentsByName } = useMcpV2ComponentsListQuery(namespace);
  const cardsReady = !isLoadingCrossplane && !isLoadingFlux && !isLoadingLandscaper && !isLoadingEso;
  // Hold graph mount until the cards' 0.3s height transition (index.css) has
  // settled — otherwise the graph layout fights with concurrent card animations.
  const [graphReady, setGraphReady] = useState(false);
  useEffect(() => {
    if (!cardsReady) return;
    const id = setTimeout(() => setGraphReady(true), 400);
    return () => clearTimeout(id);
  }, [cardsReady]);
  const setTabFromSection = (sectionId: McpPageSectionId) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev);
      newParams.set('tab', sectionId);
      return newParams;
    });
  };

  const showBreadcrumbs = searchParams.get('showBreadcrumbs') !== 'false';

  const displayName =
    mcp?.metadata?.annotations && typeof mcp.metadata.annotations === 'object'
      ? (mcp.metadata.annotations as Record<string, string | undefined>)[DISPLAY_NAME_ANNOTATION]
      : undefined;
  useDocumentTitle(displayName || controlPlaneName);

  const roleBindings = useMemo(() => flattenOidcRoleBindings(mcp?.spec?.iam?.oidc), [mcp?.spec?.iam?.oidc]);
  const egressIp = useMemo(
    () => extractEgressIpInfo(mcp?.metadata?.annotations, mcp?.status?.conditions),
    [mcp?.metadata?.annotations, mcp?.status?.conditions],
  );

  const handleEditManagedControlPlaneWizardClose = () => {
    setIsEditManagedControlPlaneWizardOpen(false);
    setEditManagedControlPlaneWizardSection(undefined);
  };

  const handleSectionChange = (e: { detail: { selectedSectionId: string } }) => {
    const newSectionId = e.detail.selectedSectionId as McpPageSectionId;
    setTabFromSection(newSectionId);
  };
  if (isLoading) {
    return (
      <Center>
        <BusyIndicator active />
      </Center>
    );
  }

  if (!projectName || !workspaceName || !controlPlaneName || isNotFoundError(error) || (!isLoading && !mcp)) {
    return <NotFoundBanner entityType={t('Entities.ManagedControlPlane')} />;
  }

  if (error || !mcp) {
    return (
      <Center>
        <IllustratedError details={error?.message} />
      </Center>
    );
  }

  const isComponentInstalledCrossplane = !!crossplaneData?.isInstalled;
  const isComponentInstalledFlux = !!fluxData?.isInstalled;
  const isComponentInstalledLandscaper = !!landscaperData?.isInstalled;

  if (mode === 'open-source') {
    return (
      <McpContextProvider
        context={{
          project: projectName,
          workspace: workspaceName,
          name: controlPlaneName,
        }}
        isV2
        preloadedAccess={mcp.status?.access}
        preloadedNamespace={mcp.metadata?.namespace}
      >
        <AuthProviderMcp>
          <WithinManagedControlPlane>
            <ManagedControlPlaneAuthorization>
              <McpDragDropRegistrar name={controlPlaneName} />
              <OpenSourceHeadlamp
                key={`${projectName}/${workspaceName}/${controlPlaneName}`}
                projectName={projectName}
                workspaceName={workspaceName}
                controlPlaneName={controlPlaneName}
                mcpCreationTimestamp={mcp.metadata?.creationTimestamp}
                mcpCreatedBy={
                  (mcp.metadata?.annotations as Record<string, string> | undefined)?.['openmcp.cloud/created-by']
                }
                mcpPhase={mcp.status?.phase}
                mcpConditions={mcp.status?.conditions}
                mcpDeletionTimestamp={mcp.metadata?.deletionTimestamp}
                egressIp={egressIp}
                roleBindings={roleBindings}
                onEditMcp={() => setIsEditManagedControlPlaneWizardOpen(true)}
              />
              <EditControlPlaneV2WizardDataLoader
                isOpen={isEditManagedControlPlaneWizardOpen}
                setIsOpen={handleEditManagedControlPlaneWizardClose}
                namespace={namespace}
                resourceName={controlPlaneName}
                initialSection={editManagedControlPlaneWizardSection}
              />
            </ManagedControlPlaneAuthorization>
          </WithinManagedControlPlane>
        </AuthProviderMcp>
      </McpContextProvider>
    );
  }

  return (
    <McpContextProvider
      context={{
        project: projectName,
        workspace: workspaceName,
        name: controlPlaneName,
      }}
      isV2
      preloadedAccess={mcp.status?.access}
      preloadedNamespace={mcp.metadata?.namespace}
    >
      <AuthProviderMcp>
        <WithinManagedControlPlane>
          <ManagedControlPlaneAuthorization>
            <LegacyModeShellBarSync
              controlPlaneName={controlPlaneName}
              projectName={projectName}
              workspaceName={workspaceName}
              namespace={mcp?.metadata?.namespace}
              egressIp={egressIp}
              mcpStatus={
                mcp?.metadata?.deletionTimestamp
                  ? { status: ReadyStatus.InDeletion, conditions: mcp.status?.conditions ?? [] }
                  : mcp?.status
              }
              onEditMcp={() => setIsEditManagedControlPlaneWizardOpen(true)}
            />
            <McpDragDropRegistrar name={controlPlaneName} />
            <ObjectPage
              mode="IconTabBar"
              titleArea={
                <ObjectPageTitle
                  header={displayName || controlPlaneName}
                  subHeader={t('Entities.ManagedControlPlane')}
                  breadcrumbs={showBreadcrumbs ? <BreadcrumbFeedbackHeader /> : undefined}
                  //TODO: actionBar should use Toolbar and ToolbarButton for consistent design
                  actionsBar={
                    <div className={styles.actionsBar}>
                      <YamlViewButton
                        variant="loader"
                        workspaceName={mcp?.metadata?.namespace}
                        resourceType={'controlplanes'}
                        resourceName={controlPlaneName}
                        withoutApiConfig
                      />
                      <CopyKubeconfigButton />
                      <ControlPlanePageMenu
                        setIsEditManagedControlPlaneWizardOpen={setIsEditManagedControlPlaneWizardOpen}
                        isEditDisabled={!!mcp?.metadata?.deletionTimestamp}
                      />
                      <EditControlPlaneV2WizardDataLoader
                        isOpen={isEditManagedControlPlaneWizardOpen}
                        setIsOpen={handleEditManagedControlPlaneWizardClose}
                        namespace={namespace}
                        resourceName={controlPlaneName}
                        initialSection={editManagedControlPlaneWizardSection}
                      />
                    </div>
                  }
                />
              }
              selectedSectionId={selectedSectionId}
              headerArea={
                <ObjectPageHeader>
                  <FlexBox alignItems={'Baseline'} gap={'2.5rem'}>
                    <McpHeader mcp={mcp} />
                    <FlexBox direction="Column">
                      <Text className={styles.statusLabel}>{t('common.status')}:</Text>
                      <ControlPlaneStatusPopoverButton
                        phase={mcp.status?.phase}
                        conditions={mcp.status?.conditions}
                        deletionTimestamp={mcp.metadata?.deletionTimestamp}
                        services={componentsByName[controlPlaneName]}
                        projectName={projectName}
                        workspaceName={workspaceName}
                        mcpName={controlPlaneName}
                        creationTimestamp={mcp.metadata?.creationTimestamp}
                        source="detail"
                        large
                      />
                    </FlexBox>
                    <McpMembersAvatarView roleBindings={roleBindings} clusterRoles />

                    <FlexBox direction="Column">
                      <Text className={styles.supportInfoText}>{t('SupportInfo.sectionLabel')}</Text>
                      <McpSupportInfoTag
                        namespace={mcp.metadata?.namespace ?? namespace ?? ''}
                        resourceName={controlPlaneName}
                        resolved={resolvedSupportInfo}
                      />
                    </FlexBox>
                  </FlexBox>
                </ObjectPageHeader>
              }
              onSelectedSectionChange={handleSectionChange}
            >
              <ObjectPageSection id="overview" titleText={t('McpPage.overviewTitle')}>
                <ObjectPageSubSection id="dashboard" titleText={t('McpPage.dashboardTitle')} className={styles.section}>
                  <ComponentsDashboardV2
                    crossplaneData={crossplaneData}
                    fluxData={fluxData}
                    landscaperData={landscaperData}
                    esoData={esoData}
                    ocmData={ocmData}
                    kroData={kroData}
                    metricsOperatorData={metricsOperatorData}
                    mcpName={controlPlaneName ?? ''}
                    mcpNamespace={namespace ?? ''}
                    onNavigateToMcpSection={setTabFromSection}
                  />
                </ObjectPageSubSection>
                <ObjectPageSubSection id="graph" titleText={t('McpPage.graphTitle')} className={styles.section}>
                  {graphReady && <Graph />}
                </ObjectPageSubSection>
                <ObjectPageSubSection
                  id="configmaps"
                  titleText={t('McpPage.configMapsTitle')}
                  className={styles.section}
                >
                  <McpConfigMaps />
                </ObjectPageSubSection>
                <ObjectPageSubSection id="secrets" titleText={t('McpPage.secretsTitle')} className={styles.section}>
                  <McpSecrets />
                </ObjectPageSubSection>
              </ObjectPageSection>

              {isComponentInstalledCrossplane && (
                <ObjectPageSection id="crossplane" titleText={t('McpPage.crossplaneTitle')}>
                  <ObjectPageSubSection
                    id="providers"
                    titleText={t('McpPage.providersTitle')}
                    className={styles.section}
                  >
                    <Providers />
                  </ObjectPageSubSection>
                  <ObjectPageSubSection
                    id="provider-configs"
                    titleText={t('McpPage.providerConfigsTitle')}
                    className={styles.section}
                  >
                    <ProvidersConfig />
                  </ObjectPageSubSection>
                  <ObjectPageSubSection
                    id="managed-resources"
                    titleText={t('McpPage.managedResourcesTitle')}
                    className={styles.section}
                  >
                    <ManagedResources />
                  </ObjectPageSubSection>
                </ObjectPageSection>
              )}

              {isComponentInstalledFlux && (
                <ObjectPageSection id="flux" titleText={t('McpPage.fluxTitle')}>
                  <ObjectPageSubSection
                    id="git-repositories"
                    titleText={t('McpPage.gitRepositoriesTitle')}
                    className={styles.section}
                  >
                    <GitRepositories />
                  </ObjectPageSubSection>
                  <ObjectPageSubSection
                    id="kustomizations"
                    titleText={t('McpPage.kustomizationsTitle')}
                    className={styles.section}
                  >
                    <Kustomizations />
                  </ObjectPageSubSection>
                </ObjectPageSection>
              )}

              {isComponentInstalledLandscaper && (
                <ObjectPageSection id="landscaper" titleText={t('McpPage.landscaperTitle')} className={styles.section}>
                  <Landscapers />
                </ObjectPageSection>
              )}
            </ObjectPage>
          </ManagedControlPlaneAuthorization>
        </WithinManagedControlPlane>
      </AuthProviderMcp>
    </McpContextProvider>
  );
}
