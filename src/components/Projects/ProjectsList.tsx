import { AnalyticalTable, AnalyticalTableColumnDefinition, CheckBox } from '@ui5/webcomponents-react';
import { Link } from '../Ui/Link';
import { Tag } from '../Ui/Tag';

import '@ui5/webcomponents-icons/dist/copy';
import { t } from 'i18next';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useRememberedProject } from '../../hooks/useRememberedProject.ts';
import { useTelemetry } from '../../lib/telemetry/telemetry.ts';
import { useProjectMembers as _useProjectMembers } from '../../spaces/onboarding/hooks/useProjectMembers';
import { useProjectsQuery as _useProjectsQuery } from '../../spaces/onboarding/hooks/useProjectsQuery';
import { purposeColorScheme, purposeLabel } from '../../lib/supportInfo.ts';
import { projectnameToNamespace } from '../../utils';
import { formatDateAsTimeAgo } from '../../utils/i18n/timeAgo';
import { EditProjectDialogContainer } from '../Dialogs/EditProjectDialogContainer.tsx';
import { CopyButton } from '../Shared/CopyButton.tsx';
import IllustratedError from '../Shared/IllustratedError.tsx';
import Loading from '../Shared/Loading.tsx';
import { ResourceSearchBar } from '../Shared/ResourceSearchBar.tsx';
import useLuigiNavigate from '../Shared/useLuigiNavigate.tsx';
import { FadeIn } from '../Ui/FadeIn/FadeIn.tsx';
import { HoverRevealTag } from '../Ui/HoverRevealTag/HoverRevealTag.tsx';
import { YamlViewButton } from '../Yaml/YamlViewButton.tsx';
import { ProjectMembersCell } from './ProjectMembersCell.tsx';
import styles from './ProjectsList.module.css';
import { ProjectsListItemMenu } from './ProjectsListItemMenu.tsx';
import { ProjectSupportInfoPopover } from './ProjectSupportInfoPopover.tsx';
import { BusyIndicator } from '../Ui/BusyIndicator';

type ProjectListRow = {
  projectName: string;
};

function getProjectName(instance: { cell: { row: { original: unknown } } }): string {
  return (instance.cell.row.original as ProjectListRow).projectName;
}

function CreatedAtCell({
  projectName,
  onTimestamp,
  useProjectMembers,
}: {
  projectName: string;
  onTimestamp: (name: string, ts: string) => void;
  useProjectMembers: typeof _useProjectMembers;
}) {
  const { creationTimestamp, isLoading } = useProjectMembers(projectName);

  if (!isLoading && creationTimestamp) onTimestamp(projectName, creationTimestamp);
  if (isLoading || !creationTimestamp) return null;
  return (
    <FadeIn>
      <span title={new Date(creationTimestamp).toLocaleString()}>{formatDateAsTimeAgo(creationTimestamp)}</span>
    </FadeIn>
  );
}

function ProjectDisplayNameCell({
  projectName,
  onDisplayName,
  useProjectMembers,
}: {
  projectName: string;
  onDisplayName: (name: string, displayName: string) => void;
  useProjectMembers: typeof _useProjectMembers;
}) {
  const { displayName, isLoading } = useProjectMembers(projectName);
  useEffect(() => {
    if (!isLoading && displayName) onDisplayName(projectName, displayName);
  }, [isLoading, displayName, projectName, onDisplayName]);
  if (isLoading) return <BusyIndicator active size="S" />;
  return <FadeIn>{displayName ?? ''}</FadeIn>;
}

function MetadataCell({
  projectName,
  useProjectMembers,
}: {
  projectName: string;
  useProjectMembers: typeof _useProjectMembers;
}) {
  const { supportLandscape, supportServiceIds, supportSecurityContacts, supportOpsContacts, isLoading } =
    useProjectMembers(projectName);
  const openerId = `metadata-${projectName}`;
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  if (isLoading) return <BusyIndicator active size="S" />;

  if (!supportLandscape) {
    return (
      <FadeIn>
        <HoverRevealTag
          delay={50}
          className={styles.metadataTag}
          colorScheme={purposeColorScheme(undefined)}
          copy={t('SupportInfo.addButton')}
          design="Set2"
          id={openerId}
          onClick={() => setEditOpen(true)}
        />
        {editOpen && (
          <EditProjectDialogContainer
            isOpen={editOpen}
            setIsOpen={setEditOpen}
            projectName={projectName}
            initialStep="supportInfo"
            source="support-cta"
          />
        )}
      </FadeIn>
    );
  }

  return (
    <FadeIn>
      <Tag
        id={openerId}
        interactive
        design="Set2"
        colorScheme={purposeColorScheme(supportLandscape)}
        className={styles.metadataTag}
        onClick={() => setPopoverOpen(true)}
      >
        {purposeLabel(t, supportLandscape)}
      </Tag>
      {popoverOpen && (
        <ProjectSupportInfoPopover
          opener={openerId}
          open={popoverOpen}
          supportLandscape={supportLandscape}
          supportServiceIds={supportServiceIds}
          supportSecurityContacts={supportSecurityContacts}
          supportOpsContacts={supportOpsContacts}
          onClose={() => setPopoverOpen(false)}
          onEditClick={() => setEditOpen(true)}
        />
      )}
      {editOpen && (
        <EditProjectDialogContainer
          isOpen={editOpen}
          setIsOpen={setEditOpen}
          projectName={projectName}
          initialStep="supportInfo"
          source="metadata-popover"
        />
      )}
    </FadeIn>
  );
}

interface Props {
  useProjectsQuery?: typeof _useProjectsQuery;
  useProjectMembers?: typeof _useProjectMembers;
  onProjectSelect?: (projectName: string) => void;
}

export interface ProjectsListHandle {
  refetch: () => Promise<string[]>;
}

const ProjectsList = forwardRef<ProjectsListHandle, Props>(function ProjectsList(
  { useProjectsQuery = _useProjectsQuery, useProjectMembers = _useProjectMembers, onProjectSelect }: Props = {},
  ref,
) {
  const navigate = useLuigiNavigate();
  const { data, error, isPending, refetch } = useProjectsQuery();

  useImperativeHandle(ref, () => ({ refetch }), [refetch]);
  const timestampsRef = useRef<Map<string, string>>(new Map());
  const displayNamesRef = useRef<Map<string, string>>(new Map());
  const [search, setSearch] = useState('');
  const [displayNamesVersion, setDisplayNamesVersion] = useState(0);

  const telemetry = useTelemetry();
  const { setRememberedProject } = useRememberedProject();
  const [setAsDefault, setSetAsDefault] = useState(false);
  const setAsDefaultRef = useRef(false);
  useEffect(() => {
    setAsDefaultRef.current = setAsDefault;
  }, [setAsDefault]);

  const hasFiredSearchedRef = useRef(false);
  const handleSearchChange = useCallback(
    (value: string) => {
      if (value === '' && hasFiredSearchedRef.current) {
        hasFiredSearchedRef.current = false;
      } else if (value !== '' && !hasFiredSearchedRef.current) {
        telemetry.track({ category: 'project-list', action: 'searched' });
        hasFiredSearchedRef.current = true;
      }
      setSearch(value);
    },
    [telemetry],
  );

  const handleTimestamp = (name: string, ts: string) => {
    timestampsRef.current.set(name, ts);
  };

  const handleDisplayName = (name: string, displayName: string) => {
    if (displayNamesRef.current.get(name) === displayName) return;
    displayNamesRef.current.set(name, displayName);
    setDisplayNamesVersion((v) => v + 1);
  };

  const rows = useMemo<ProjectListRow[]>(() => {
    const query = search.trim().toLowerCase();
    return (
      data
        ?.map((projectName) => ({
          projectName,
        }))
        // eslint-disable-next-line react-hooks/refs
        .filter(({ projectName }) => {
          if (!query) return true;
          if (projectName.toLowerCase().includes(query)) return true;
          const dn = displayNamesRef.current.get(projectName)?.toLowerCase() ?? '';
          return dn.includes(query);
        })
        .sort((a, b) => a.projectName.localeCompare(b.projectName)) ?? []
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, search, displayNamesVersion]);

  const tableContainerRef = useRef<HTMLDivElement>(null);

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (rows.length === 1) {
        const { projectName } = rows[0];
        if (setAsDefaultRef.current) {
          telemetry.track({ category: 'project-list', action: 'set-as-default', trigger: 'keyboard' });
          setRememberedProject(projectName);
        }
        onProjectSelect?.(projectName);
        navigate(`/projects/${projectName}`);
      } else if (rows.length > 1) {
        telemetry.track({ category: 'project-list', action: 'search-enter-pressed' });
        tableContainerRef.current?.querySelector<HTMLElement>('ui5-link')?.focus();
      }
    },
    [rows, navigate, onProjectSelect, setRememberedProject, telemetry],
  );

  const columns: AnalyticalTableColumnDefinition[] = useMemo(
    () => [
      {
        Header: t('ProjectsListView.title'),
        accessor: 'projectName',
        Cell: (instance) => {
          const projectName = getProjectName(instance);
          return (
            <div className={styles.nameCell}>
              <Link
                className={styles.nameLink}
                design="Emphasized"
                onClick={() => {
                  if (setAsDefaultRef.current) {
                    setRememberedProject(projectName);
                    telemetry.track({ category: 'project', action: 'remembered', source: 'list' });
                    telemetry.track({ category: 'project-list', action: 'set-as-default', trigger: 'click' });
                  }
                  telemetry.track({ category: 'project-list', action: 'navigated', trigger: 'click' });
                  onProjectSelect?.(projectName);
                  navigate(`/projects/${projectName}`);
                }}
              >
                {projectName}
              </Link>
              <CopyButton collapsible text={projectnameToNamespace(projectName)} source="project-namespace" />
            </div>
          );
        },
      },
      {
        Header: t('ProjectsListView.displayNameHeader'),
        accessor: 'displayName',
        Cell: (instance) => (
          <ProjectDisplayNameCell
            projectName={getProjectName(instance)}
            useProjectMembers={useProjectMembers}
            onDisplayName={handleDisplayName}
          />
        ),
      },
      {
        Header: t('ProjectsListView.createdHeader'),
        accessor: 'creationTimestamp',
        width: 120,
        disableFilters: true,
        responsiveMinWidth: 1200,
        sortType: (rowA: { original: ProjectListRow }, rowB: { original: ProjectListRow }) => {
          const a = timestampsRef.current.get(rowA.original.projectName) ?? '';
          const b = timestampsRef.current.get(rowB.original.projectName) ?? '';
          return a.localeCompare(b);
        },
        Cell: (instance) => (
          <CreatedAtCell
            projectName={getProjectName(instance)}
            useProjectMembers={useProjectMembers}
            onTimestamp={handleTimestamp}
          />
        ),
      },
      {
        Header: t('ProjectsListView.membersHeader'),
        accessor: 'members',
        width: 220,
        disableFilters: true,
        disableSortBy: true,
        Cell: (instance) => (
          <ProjectMembersCell projectName={getProjectName(instance)} useProjectMembers={useProjectMembers} />
        ),
      },
      {
        Header: t('ProjectsListView.metadataHeader'),
        accessor: 'metadata',
        width: 120,
        disableFilters: true,
        disableSortBy: true,
        Cell: (instance) => (
          <MetadataCell projectName={getProjectName(instance)} useProjectMembers={useProjectMembers} />
        ),
      },
      {
        Header: t('yaml.YAML'),
        accessor: 'yaml',
        width: 70,
        disableFilters: true,
        disableSortBy: true,
        hAlign: 'Center' as const,
        Cell: (instance) => (
          <div className={styles.centeredCell}>
            <YamlViewButton variant="loader" resourceType="projects" resourceName={getProjectName(instance)} />
          </div>
        ),
      },
      {
        Header: '',
        accessor: 'options',
        width: 55,
        disableFilters: true,
        disableSortBy: true,
        hAlign: 'Center' as const,
        Cell: (instance) => (
          <div className={styles.centeredCell}>
            <ProjectsListItemMenu projectName={getProjectName(instance)} />
          </div>
        ),
      },
    ],
    [navigate, useProjectMembers, onProjectSelect, setRememberedProject, telemetry],
  );

  if (isPending) {
    return <Loading />;
  }
  if (error) {
    return <IllustratedError details={error.message} />;
  }

  return (
    <FadeIn>
      {!isPending && data.length > 0 && (
        <ResourceSearchBar focusOnMount value={search} onChange={handleSearchChange} onKeyDown={handleSearchKeyDown} />
      )}
      <div ref={tableContainerRef}>
        <AnalyticalTable
          style={{
            maxWidth: '1280px',
            margin: '10px auto 0px auto',
            width: '100%',
            borderRadius: '12px',
            overflow: 'hidden',
          }}
          sortable
          className={styles.table}
          columns={columns}
          data={rows}
          loading={isPending}
          minRows={10}
        />
      </div>
      <div
        style={{
          maxWidth: '1280px',
          margin: '10px auto 0px auto',
          width: '100%',
          overflow: 'hidden',
        }}
      >
        <CheckBox
          checked={setAsDefault}
          text={t('ProjectsListView.setDefaultProject')}
          onChange={() => setSetAsDefault((v) => !v)}
        />
      </div>
    </FadeIn>
  );
});

export default ProjectsList;
