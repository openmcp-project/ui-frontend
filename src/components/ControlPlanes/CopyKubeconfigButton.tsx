import { Button } from '../Ui/Button';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard.ts';
import { useRef, useState } from 'react';
import '@ui5/webcomponents-icons/dist/copy';
import '@ui5/webcomponents-icons/dist/accept';
import { useMcp } from '../../lib/shared/McpContext.tsx';
import { useTranslation } from 'react-i18next';
import { telemetry, useTelemetry } from '../../lib/telemetry/telemetry.ts';
import { Menu, MenuItem } from '../Ui/Menu';

export default function CopyKubeconfigButton() {
  const popoverRef = useRef(null);
  const [open, setOpen] = useState(false);
  const { copyToClipboard } = useCopyToClipboard();
  const { t } = useTranslation();
  const telemetry = useTelemetry();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleOpenerClick = (e: any) => {
    if (popoverRef.current) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ref = popoverRef.current as any;
      ref.opener = e.target;
      setOpen((prev) => !prev);
    }
  };
  const mcp = useMcp();

  return (
    <>
      <Button icon="slim-arrow-down" icon-end onClick={handleOpenerClick}>
        {t('CopyKubeconfigButton.kubeconfigButton')}
      </Button>
      <Menu
        ref={popoverRef}
        open={open}
        onClose={() => setOpen(false)}
        onItemClick={(event) => {
          if (event.detail.item.dataset.action === 'download') {
            DownloadKubeconfig(mcp.kubeconfig, mcp.name);
            telemetry.track({ category: 'kubeconfig', action: 'downloaded', source: 'controlplane-detail' });
            return;
          }
          if (event.detail.item.dataset.action === 'copy') {
            void copyToClipboard(mcp.kubeconfig ?? '');
            telemetry.track({ category: 'kubeconfig', action: 'copied', source: 'controlplane-detail' });
          }

          setOpen(false);
        }}
      >
        <MenuItem
          key={'download'}
          disabled={!mcp.kubeconfig}
          text={t('CopyKubeconfigButton.menuDownload')}
          data-action="download"
          icon="download"
        />
        <MenuItem key={'copy'} text={t('CopyKubeconfigButton.menuCopy')} data-action="copy" icon="copy" />
      </Menu>
    </>
  );
}

export function DownloadKubeconfig(config: string | undefined, displayName: string) {
  if (!config) return;

  const filename = 'kubeconfig-' + displayName + '.yaml';

  try {
    const file = new File([config], filename, {
      type: 'application/yaml',
    });

    const link = document.createElement('a');
    const url = URL.createObjectURL(file);

    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    telemetry().report(error, {
      message: 'Could not download Kubeconfig',
      context: { config, displayName },
    });
  }
}
