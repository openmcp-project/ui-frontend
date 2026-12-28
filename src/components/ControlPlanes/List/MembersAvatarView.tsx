import { Avatar, AvatarGroup } from '@ui5/webcomponents-react';
import AvatarGroupType from '@ui5/webcomponents/dist/types/AvatarGroupType.js';
import PopoverPlacement from '@ui5/webcomponents/dist/types/PopoverPlacement.js';
import { lazy, Suspense, useId, useMemo, useState } from 'react';
import { Member } from '../../../lib/api/types/shared/members';
import type { TelemetryFeature } from '../../../lib/telemetry/features.ts';
import { useTelemetry } from '../../../lib/telemetry/telemetry.ts';
import { avatarColorSchemeForEmail, generateInitialsForEmail } from '../../Helper/generateInitialsForEmail.ts';
import styles from './MembersAvatarView.module.css';
import { BusyIndicator } from '../../Ui/BusyIndicator';
import { ResponsivePopover } from '../../Ui/Popover';

const MemberTable = lazy(() => import('../../Members/MemberTable.tsx').then((m) => ({ default: m.MemberTable })));

type MembersViewedSource = Extract<TelemetryFeature, { category: 'members'; action: 'viewed' }>['source'];

interface Props {
  members: Member[];
  hideNamespaceColumn?: boolean;
  source: MembersViewedSource;
  maxWidth?: string;
  // ControlPlane (v2) members: roles are Kubernetes RBAC role refs — see MemberTable.
  clusterRoles?: boolean;
  // ControlPlane (v2): ClusterRoles that exist, so missing roles are marked in the read-only table.
  existingClusterRoles?: string[];
}

export function MembersAvatarView({
  members,
  hideNamespaceColumn = false,
  source,
  maxWidth = '200px',
  clusterRoles = false,
  existingClusterRoles,
}: Props) {
  const openerId = useId();
  const [popoverIsOpen, setPopoverIsOpen] = useState(false);
  const telemetry = useTelemetry();

  const dedupedAvatarMembers = useMemo(() => {
    const seen = new Set<string>();
    return members.filter((member) => {
      const k = `${member.name}-${member.namespace ?? ''}-${member.provider ?? ''}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [members]);

  if (dedupedAvatarMembers.length === 0) return null;

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center' }}>
      <AvatarGroup
        id={openerId}
        style={{ maxWidth }}
        type={AvatarGroupType.Group}
        onClick={() => {
          if (!popoverIsOpen) {
            telemetry.track({ category: 'members', action: 'viewed', source });
            setPopoverIsOpen(true);
          }
        }}
      >
        {dedupedAvatarMembers.map((member) => (
          <Avatar
            key={`${member.name}-${member.namespace ?? ''}-${member.provider ?? ''}`}
            colorScheme={avatarColorSchemeForEmail(member.name)}
            initials={generateInitialsForEmail(member.name)}
            accessibleName={member.name}
            size="XS"
          />
        ))}
      </AvatarGroup>
      <ResponsivePopover
        opener={openerId}
        open={popoverIsOpen}
        placement={PopoverPlacement.Bottom}
        className={styles.popover}
        onClose={() => setPopoverIsOpen(false)}
      >
        <div className={styles.content}>
          <Suspense fallback={<BusyIndicator active />}>
            {/* Only mount the table when it's open. AnalyticalTable virtualizer loops when measuring a hidden popover */}
            {popoverIsOpen && (
              <MemberTable
                members={members}
                requireAtLeastOneMember={false}
                hideNamespaceColumn={hideNamespaceColumn}
                clusterRoles={clusterRoles}
                existingClusterRoles={existingClusterRoles}
              />
            )}
          </Suspense>
        </div>
      </ResponsivePopover>
    </div>
  );
}
