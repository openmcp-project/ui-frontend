import { FC, useEffect, useMemo, useState } from 'react';
import styles from './ImportMembersDialog.module.css';
import {
  AnalyticalTable,
  AnalyticalTablePropTypes,
  SegmentedButton,
  SegmentedButtonItem,
} from '@ui5/webcomponents-react';
import { Bar } from '../Ui/Bar';
import { Button } from '../Ui/Button';

import { AnalyticalTableColumnDefinition } from '@ui5/webcomponents-react/wrappers';
import { Member, MemberRolesDetailed } from '../../lib/api/types/shared/members';
import { ACCOUNT_TYPES, AccountType } from './EditMembers.tsx';
import { RadioButtonsSelectOption } from '../Ui/RadioButtonsSelect/RadioButtonsSelect.tsx';

import { useGetProject as _useGetProject } from '../../spaces/onboarding/hooks/useGetProject.ts';
import { useGetWorkspace as _useGetWorkspace } from '../../spaces/onboarding/hooks/useGetWorkspace.ts';
import { useTranslation } from 'react-i18next';
import IllustratedError from '../Shared/IllustratedError.tsx';
import { TFunction } from 'i18next';
import { useTelemetry } from '../../lib/telemetry/telemetry.ts';
import { FlexBox } from '../Ui/FlexBox';
import { Label } from '../Ui/Label';
import { Icon } from '../Ui/Icon';
import { Dialog } from '../Ui/Dialog';
import { Option, Select } from '../Ui/Select';

type FilteredFor = 'All' | 'Users' | 'Groups' | 'ServiceAccounts';
type SourceType = 'Workspace' | 'Project';
type TableRow = {
  email: string;
  role: string;
  kind: string;
  _member: Member;
};

export interface ImportMembersDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (members: Member[]) => void;
  projectName: string;
  workspaceName?: string;
  accountTypeOptions?: RadioButtonsSelectOption[];
  useGetProject?: typeof _useGetProject;
  useGetWorkspace?: typeof _useGetWorkspace;
}
export const ImportMembersDialog: FC<ImportMembersDialogProps> = ({
  isOpen,
  projectName,
  workspaceName,
  onClose,
  onImport,
  accountTypeOptions,
  useGetProject = _useGetProject,
  useGetWorkspace = _useGetWorkspace,
}) => {
  const [filteredFor, setFilteredFor] = useState<FilteredFor>('All');
  const [sourceType, setSourceType] = useState<SourceType>('Project');
  const [selectedRowIds, setSelectedRowIds] = useState<AnalyticalTablePropTypes['selectedRowIds']>({});

  const { t } = useTranslation();
  const telemetry = useTelemetry();
  const effectiveAccountTypeOptions = accountTypeOptions ?? ACCOUNT_TYPES;
  const allowedKinds = useMemo(
    () => new Set(effectiveAccountTypeOptions.map(({ value }) => value as AccountType)),
    [effectiveAccountTypeOptions],
  );

  const availableFilters = useMemo(
    () => [
      { id: 'All' as const, label: t('common.all') },
      ...(allowedKinds.has('User') ? [{ id: 'Users' as const, label: t('Entities.Users') }] : []),
      ...(allowedKinds.has('Group') ? [{ id: 'Groups' as const, label: t('Entities.Groups') }] : []),
      ...(allowedKinds.has('ServiceAccount')
        ? [{ id: 'ServiceAccounts' as const, label: t('Entities.ServiceAccounts') }]
        : []),
    ],
    [allowedKinds, t],
  );

  // Both hooks are called unconditionally; each skips its query when its name arg is
  // undefined (dialog closed, or the other source is active).
  const {
    projectData,
    isLoading: isProjectLoading,
    error: projectError,
  } = useGetProject(isOpen && sourceType === 'Project' ? projectName : undefined);
  const {
    workspaceData,
    isLoading: isWorkspaceLoading,
    error: workspaceError,
  } = useGetWorkspace(
    isOpen && sourceType === 'Workspace' ? workspaceName : undefined,
    workspaceName ? `project-${projectName}` : undefined,
  );

  const members = sourceType === 'Project' ? projectData?.members : workspaceData?.members;
  const isLoading = sourceType === 'Project' ? isProjectLoading : isWorkspaceLoading;
  const error = sourceType === 'Project' ? projectError : workspaceError;

  const selectedMembersCount = Object.keys(selectedRowIds ?? {}).length;

  const tableData: TableRow[] = useMemo(() => {
    const sourceMembers = members ?? [];
    const showUsers = filteredFor === 'All' || filteredFor === 'Users';
    const showGroups = filteredFor === 'All' || filteredFor === 'Groups';
    const showServiceAccounts = filteredFor === 'All' || filteredFor === 'ServiceAccounts';

    return sourceMembers
      .filter(
        ({ kind }) =>
          (kind === 'User' && showUsers && allowedKinds.has('User')) ||
          (kind === 'Group' && showGroups && allowedKinds.has('Group')) ||
          (kind === 'ServiceAccount' && showServiceAccounts && allowedKinds.has('ServiceAccount')),
      )
      .map((m) => ({
        email: m.name,
        role: MemberRolesDetailed[m.roles?.[0] ?? '']?.displayValue ?? m.roles?.[0] ?? '',
        kind: m.kind,
        _member: m,
      }));
  }, [members, filteredFor, allowedKinds]);

  const columns: AnalyticalTableColumnDefinition[] = useMemo(
    () => [
      { Header: t('MemberTable.columnNameHeader'), accessor: 'email' },
      {
        Header: t('MemberTable.columnTypeHeader'),
        accessor: 'kind',
        width: 145,
        Cell: (instance) => {
          const original = instance.cell.row.original as TableRow;
          const kind = effectiveAccountTypeOptions.find(({ value }) => value === original.kind);
          return (
            <FlexBox gap={'0.5rem'} wrap={'NoWrap'}>
              <Icon name={kind?.icon} accessibleName={kind?.label} showTooltip />
              {kind?.label}
            </FlexBox>
          );
        },
      },
      { Header: t('MemberTable.columnRoleHeader'), accessor: 'role', width: 120 },
    ],
    [t, effectiveAccountTypeOptions],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedRowIds({});
  }, [isOpen]);

  useEffect(() => {
    if (filteredFor === 'All') {
      return;
    }

    const isCurrentFilterAvailable = availableFilters.some(({ id }) => id === filteredFor);
    if (!isCurrentFilterAvailable) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFilteredFor('All');
    }
  }, [availableFilters, filteredFor]);

  const handleAddMembers = () => {
    const selectedMembers = Object.entries(selectedRowIds ?? {})
      .filter(([, isSelected]) => isSelected)
      .map(([idx]) => tableData[Number(idx)]._member);

    telemetry.track({ category: 'member', action: 'added', scope: workspaceName ? 'workspace' : 'project' });
    onImport(selectedMembers);
    onClose();
  };

  return (
    <Dialog
      open={isOpen}
      headerText={t('ImportMembersDialog.dialogTitle')}
      className={styles.dialog}
      footer={
        <Bar
          endContent={
            <>
              <Button design="Transparent" onClick={onClose}>
                {t('buttons.cancel')}
              </Button>
              <Button design="Emphasized" disabled={selectedMembersCount === 0} onClick={handleAddMembers}>
                {getAddMembersButtonText(selectedMembersCount, t)}
              </Button>
            </>
          }
        />
      }
      onClose={onClose}
    >
      {error ? (
        <IllustratedError />
      ) : (
        <>
          <div className={styles.grid}>
            <div className={styles.gridColumnLabel}>
              <Label>{t('ImportMembersDialog.reuseFromLabel')}</Label>
            </div>
            <div>
              <Select
                value={sourceType}
                onChange={(e) => {
                  setSourceType(e.target.value as SourceType);
                  setSelectedRowIds({});
                }}
              >
                <Option value="Project" additionalText={t('Entities.Project')}>
                  {projectName}
                </Option>
                {!!workspaceName && (
                  <Option value="Workspace" additionalText={t('Entities.Workspace')}>
                    {workspaceName}
                  </Option>
                )}
              </Select>
            </div>
            <div className={styles.gridColumnLabel}>
              <Label>{t('ImportMembersDialog.filterForLabel')}</Label>
            </div>
            <div>
              <SegmentedButton
                onSelectionChange={(e) => {
                  setFilteredFor(e.detail.selectedItems[0].dataset.id as FilteredFor);
                  setSelectedRowIds({});
                }}
              >
                {availableFilters.map((filter) => (
                  <SegmentedButtonItem key={filter.id} data-id={filter.id} selected={filteredFor === filter.id}>
                    {filter.label}
                  </SegmentedButtonItem>
                ))}
              </SegmentedButton>
            </div>
          </div>

          <div className={styles.tableContainer}>
            <AnalyticalTable
              selectionMode="Multiple"
              scaleWidthMode="Smart"
              columns={columns}
              data={tableData}
              visibleRows={8}
              minRows={8}
              selectedRowIds={selectedRowIds}
              loading={isLoading}
              sortable
              onRowSelect={(e) => {
                setSelectedRowIds(e?.detail.selectedRowIds);
              }}
            />
          </div>
        </>
      )}
    </Dialog>
  );
};

function getAddMembersButtonText(selectedMembersCount: number, t: TFunction) {
  switch (selectedMembersCount) {
    case 0:
      return t('ImportMembersDialog.addMembersButton0');
    case 1:
      return t('ImportMembersDialog.addMembersButton1');
    default:
      return t('ImportMembersDialog.addMembersButtonN', { count: selectedMembersCount });
  }
}
