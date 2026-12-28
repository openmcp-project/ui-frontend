import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AnalyticalTable,
  AnalyticalTableColumnDefinition,
  AnalyticalTableScaleWidthMode,
} from '@ui5/webcomponents-react';
import { Panel } from '../Ui/Panel';
import { Toolbar, ToolbarSpacer } from '../Ui/Toolbar';

import { useApiResource } from '../../lib/api/useApiResource';
import IllustratedError from '../Shared/IllustratedError';
import { ProvidersListRequest } from '../../lib/api/types/crossplane/listProviders';
import { resourcesInterval } from '../../lib/shared/constants';
import { formatDateAsTimeAgo } from '../../utils/i18n/timeAgo';
import { getVersionDiff, latestAvailableVersion } from '../../utils/componentsVersions.ts';
import { useManagedServicesQuery } from '../../spaces/mcp/hooks/useManagedServicesQuery.ts';

import { YamlViewButton } from '../Yaml/YamlViewButton.tsx';

import '@ui5/webcomponents-icons/dist/sys-enter-2';
import '@ui5/webcomponents-icons/dist/sys-cancel-2';
import StatusFilter from '../Shared/StatusFilter/StatusFilter.tsx';
import { ResourceStatusCell } from '../Shared/ResourceStatusCell.tsx';
import { Resource } from '../../utils/removeManagedFieldsAndFilterData.ts';
import { Title } from '../Ui/Title';

type ProvidersRow = {
  name: string;
  version: string;
  latestAvailable: string | undefined;
  healthy: string;
  healthyTransitionTime: string;
  healthyMessage: string;
  installed: string;
  installedTransitionTime: string;
  installedMessage: string;
  created: string;
  item: unknown;
};

export function Providers() {
  const { t } = useTranslation();
  const { crossplaneProviders } = useManagedServicesQuery();

  const {
    data: providers,
    error,
    isLoading,
  } = useApiResource(ProvidersListRequest, {
    refreshInterval: resourcesInterval,
  });

  const columns: AnalyticalTableColumnDefinition[] = useMemo(
    () => [
      {
        Header: t('Providers.tableHeaderName'),
        accessor: 'name',
      },
      {
        Header: t('Providers.tableHeaderVersion'),
        accessor: 'version',
        Cell: (cellData) => {
          const row = cellData.cell.row.original as ProvidersRow;
          const diff = getVersionDiff(row.version, row.latestAvailable ?? '');
          return (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {row.latestAvailable && (
                <span
                  style={{
                    color:
                      diff === 'major' ? '#f97316' : diff === 'minor' ? '#f0ab00' : 'var(--sapPositiveColor, #188918)',
                    fontSize: '0.75rem',
                    whiteSpace: 'nowrap',
                    cursor: 'default',
                  }}
                  title={t('Providers.updateAvailable', { version: row.latestAvailable })}
                >
                  ↑ {row.latestAvailable}
                </span>
              )}
              {row.version}
            </span>
          );
        },
      },
      {
        Header: t('Providers.tableHeaderCreated'),
        accessor: 'created',
      },
      {
        Header: t('Providers.tableHeaderInstalled'),
        accessor: 'installed',
        hAlign: 'Center',
        width: 125,
        Filter: ({ column }) => <StatusFilter column={column} />,
        filter: 'equals',
        Cell: (cellData) =>
          cellData.cell.row.original?.installed != null ? (
            <ResourceStatusCell
              isOk={cellData.cell.row.original?.installed === 'true'}
              transitionTime={cellData.cell.row.original?.installedTransitionTime as string}
              positiveText={t('common.installed')}
              negativeText={t('errors.installError')}
              message={cellData.cell.row.original?.installedMessage as string}
            />
          ) : null,
      },
      {
        Header: t('Providers.tableHeaderHealthy'),
        accessor: 'healthy',
        hAlign: 'Center',
        width: 125,
        Filter: ({ column }) => <StatusFilter column={column} />,
        filter: 'equals',
        Cell: (cellData) =>
          cellData.cell.row.original?.installed != null ? (
            <ResourceStatusCell
              isOk={cellData.cell.row.original?.healthy === 'true'}
              transitionTime={cellData.cell.row.original?.healthyTransitionTime as string}
              positiveText={t('common.healthy')}
              negativeText={t('errors.notHealthy')}
              message={cellData.cell.row.original?.healthyMessage as string}
            />
          ) : null,
      },
      {
        Header: t('yaml.YAML'),
        hAlign: 'Center',
        width: 75,
        accessor: 'yaml',
        disableFilters: true,
        Cell: (cellData) => (
          <YamlViewButton variant="resource" resource={cellData.cell.row.original?.item as Resource} />
        ),
      },
    ],
    [t],
  );

  const rows: ProvidersRow[] = useMemo(
    () =>
      providers?.items?.map((item) => {
        const installed = item.status?.conditions?.find((condition) => condition.type === 'Installed');
        const healthy = item.status?.conditions?.find((condition) => condition.type === 'Healthy');
        const version = item.spec.package.match(/\d+(\.\d+)+/g)?.toString() ?? '';
        const catalogEntry = crossplaneProviders.find((p) => p.name === item.metadata.name);
        const catalogVersions = catalogEntry?.versions.map((v) => v.version) ?? [];
        return {
          name: item.metadata.name,
          created: formatDateAsTimeAgo(item.metadata.creationTimestamp),
          installed: installed?.status === 'True' ? 'true' : 'false',
          installedTransitionTime: installed?.lastTransitionTime ?? '',
          healthy: healthy?.status === 'True' ? 'true' : 'false',
          healthyTransitionTime: healthy?.lastTransitionTime ?? '',
          version,
          latestAvailable: latestAvailableVersion(version, catalogVersions),
          item: item,
          healthyMessage: healthy?.message ?? healthy?.reason ?? '',
          installedMessage: installed?.message ?? installed?.reason ?? '',
        };
      }) ?? [],
    [providers?.items, crossplaneProviders],
  );

  const tableOptions = useMemo(
    () => ({
      autoResetHiddenColumns: false,
      autoResetPage: false,
      autoResetExpanded: false,
      autoResetGroupBy: false,
      autoResetSelectedRows: false,
      autoResetSortBy: false,
      autoResetFilters: false,
      autoResetRowState: false,
      autoResetResize: false,
    }),
    [],
  );

  return (
    <>
      {error && <IllustratedError details={error.message} />}

      {!error && (
        <Panel
          fixed
          header={
            <Toolbar>
              <Title>{t('common.resourcesCount', { count: rows.length })}</Title>
              <ToolbarSpacer />
            </Toolbar>
          }
        >
          <AnalyticalTable
            columns={columns}
            data={rows}
            minRows={1}
            scaleWidthMode={AnalyticalTableScaleWidthMode.Smart}
            loading={isLoading}
            filterable
            retainColumnWidth
            reactTableOptions={tableOptions}
          />
        </Panel>
      )}
    </>
  );
}
