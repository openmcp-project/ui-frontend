import { IllustratedMessage } from '@ui5/webcomponents-react';
import { Button } from '../../Ui/Button';
import '@ui5/webcomponents-fiori/dist/illustrations/NoData.js';
import '@ui5/webcomponents-fiori/dist/illustrations/EmptyList.js';
import '@ui5/webcomponents-fiori/dist/illustrations/NoSearchResults.js';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { useState, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SupportInfo } from '../../../lib/supportInfo.ts';
import { useDeleteWorkspace as _useDeleteWorkspace } from '../../../spaces/onboarding/hooks/useDeleteWorkspace.ts';
import { useProjectMembers as _useProjectMembers } from '../../../spaces/onboarding/hooks/useProjectMembers.ts';
import { useMcpsQuery as _useMcpsQuery } from '../../../spaces/onboarding/hooks/useMcpsQuery.ts';
import { useMcpV2ComponentsListQuery as _useMcpV2ComponentsListQuery } from '../../../spaces/controlPlaneV2/components/Kpi/useMcpV2ComponentsListQuery.ts';
import { useLink } from '../../../lib/shared/useLink.ts';
import { useAuthOnboarding } from '../../../spaces/onboarding/auth/AuthContextOnboarding.tsx';
import { Workspace } from '../../../spaces/onboarding/types/Workspace.ts';
import { ControlPlaneListWorkspaceGridTile } from './ControlPlaneListWorkspaceGridTile.tsx';
import { FlexBox } from '../../Ui/FlexBox';

interface Props {
  projectName: string;
  workspaces: Workspace[];
  search?: string;
  expandedWorkspaces: Set<string>;
  onToggleWorkspace: (workspaceName: string) => void;
  useAuthOnboardingHook?: typeof useAuthOnboarding;
  useMcpsQuery?: typeof _useMcpsQuery;
  useDeleteWorkspace?: typeof _useDeleteWorkspace;
  useMcpV2ComponentsListQuery?: typeof _useMcpV2ComponentsListQuery;
  useProjectMembers?: typeof _useProjectMembers;
}

export default function ControlPlaneListAllWorkspaces({
  projectName,
  workspaces,
  search = '',
  expandedWorkspaces,
  onToggleWorkspace,
  useAuthOnboardingHook = useAuthOnboarding,
  useMcpsQuery = _useMcpsQuery,
  useDeleteWorkspace = _useDeleteWorkspace,
  useMcpV2ComponentsListQuery = _useMcpV2ComponentsListQuery,
  useProjectMembers = _useProjectMembers,
}: Props) {
  const { workspaceCreationGuide } = useLink();
  const { t } = useTranslation();

  const { supportLandscape, supportServiceIds, supportSecurityContacts, supportOpsContacts } =
    useProjectMembers(projectName);
  const projectSupportInfo = useMemo<SupportInfo>(
    () => ({ supportLandscape, supportServiceIds, supportSecurityContacts, supportOpsContacts }),
    [supportLandscape, supportServiceIds, supportSecurityContacts, supportOpsContacts],
  );

  const query = search.trim().toLowerCase();

  // Remembers the last non-empty list so a transient empty response from a subscription-driven
  // refetch (see useWorkspacesQuery) can't swap every tile out for the empty-state illustration —
  // that would unmount any open create/edit wizard along with it. Adjusted during render (not an
  // effect) to avoid an extra render pass, mirroring the pattern in ControlPlaneListWorkspaceGridTile.
  const [lastNonEmptyWorkspaces, setLastNonEmptyWorkspaces] = useState<Workspace[]>(workspaces);
  if (workspaces.length > 0 && workspaces !== lastNonEmptyWorkspaces) {
    setLastNonEmptyWorkspaces(workspaces);
  }
  const displayWorkspaces = workspaces.length > 0 ? workspaces : lastNonEmptyWorkspaces;

  const [visibilityState, setVisibilityState] = useState<{ query: string; map: Record<string, boolean> }>({
    query: '',
    map: {},
  });

  // Entries from a previous query are discarded by treating them as an empty map.
  const visibilityMap = visibilityState.query === query ? visibilityState.map : {};
  const allSettled = Object.keys(visibilityMap).length === workspaces.length;
  const showNoResults = !!query && allSettled && !Object.values(visibilityMap).some(Boolean);

  function handleVisibilityChange(workspaceName: string, isVisible: boolean) {
    setVisibilityState((prev) => {
      const currentMap = prev.query === query ? prev.map : {};
      if (currentMap[workspaceName] === isVisible) return prev;
      return { query, map: { ...currentMap, [workspaceName]: isVisible } };
    });
  }

  const [forbiddenWorkspaces, setForbiddenWorkspaces] = useState<Set<string>>(new Set());

  const handleForbiddenDetected = useCallback((workspaceName: string) => {
    setForbiddenWorkspaces((prev) => {
      if (prev.has(workspaceName)) return prev;
      const next = new Set(prev);
      next.add(workspaceName);
      return next;
    });
  }, []);

  if (displayWorkspaces.length === 0) {
    return (
      <FlexBox direction="Column" alignItems="Center">
        <IllustratedMessage
          name="EmptyList"
          titleText={t('ControlPlaneListAllWorkspaces.emptyListTitleMessage')}
          subtitleText={t('ControlPlaneListAllWorkspaces.emptyListSubtitleMessage')}
        />
        <Button
          design={ButtonDesign.Emphasized}
          icon="sap-icon://question-mark"
          onClick={() => window.open(workspaceCreationGuide, '_blank')}
        >
          {t('IllustratedBanner.helpButton')}
        </Button>
      </FlexBox>
    );
  }

  return (
    <>
      {showNoResults && (
        <FlexBox direction="Column" alignItems="Center">
          <IllustratedMessage
            name="NoSearchResults"
            titleText={t('ControlPlaneListAllWorkspaces.noSearchResultsTitle')}
            subtitleText={t('ControlPlaneListAllWorkspaces.noSearchResultsSubtitle')}
          />
        </FlexBox>
      )}
      {[
        ...displayWorkspaces.filter((ws) => !forbiddenWorkspaces.has(ws.metadata.name)),
        ...displayWorkspaces.filter((ws) => forbiddenWorkspaces.has(ws.metadata.name)),
      ].map((workspace) => (
        <ControlPlaneListWorkspaceGridTile
          key={`${projectName}-${workspace.metadata.name}`}
          projectName={projectName}
          projectSupportInfo={projectSupportInfo}
          workspace={workspace}
          search={search}
          isExpanded={expandedWorkspaces.has(workspace.metadata.name)}
          useAuthOnboardingHook={useAuthOnboardingHook}
          useMcpsQuery={useMcpsQuery}
          useDeleteWorkspace={useDeleteWorkspace}
          useMcpV2ComponentsListQuery={useMcpV2ComponentsListQuery}
          onForbiddenDetected={() => handleForbiddenDetected(workspace.metadata.name)}
          onToggleExpanded={() => onToggleWorkspace(workspace.metadata.name)}
          onVisibilityChange={(isVisible) => handleVisibilityChange(workspace.metadata.name, isVisible)}
        />
      ))}
    </>
  );
}
