import { ReactNode, useCallback, useMemo, useState } from 'react';
import { Toolbar, ToolbarButton, ToolbarSpacer } from '@ui5/webcomponents-react';
import { useTranslation } from 'react-i18next';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard.ts';
import { downloadYamlFile } from './downloadYamlFile.ts';
import { YamlCodeEditor } from './core/YamlCodeEditor.tsx';
import type { YamlValidity } from './core/useYamlValidity.ts';
import type { JSONSchema4 } from 'json-schema';
import cx from 'clsx';
import styles from './YamlBlock.module.css';
import { Title } from '../Ui/Title';

export interface YamlBlockProps {
  value: string;
  filename: string;
  title?: string;
  mode?: 'view' | 'edit';
  size?: 'fill' | 'content' | number;
  actions?: ('copy' | 'download')[];
  extraActions?: ReactNode;
  schema?: JSONSchema4;
  onChange?: (yaml: string) => void;
  onValidityChange?: (v: YamlValidity) => void;
}

export function YamlBlock({
  value,
  filename,
  title,
  mode = 'view',
  size = 'fill',
  actions = ['copy', 'download'],
  extraActions,
  schema,
  onChange,
  onValidityChange,
}: YamlBlockProps) {
  const { t } = useTranslation();
  const { copyToClipboard } = useCopyToClipboard();

  // Track user edits separately so Copy/Download always reflect the visible content.
  // In view mode onChange is never called, so liveValue falls back to the value prop.
  const [editedValue, setEditedValue] = useState<string | null>(null);
  const [prevValue, setPrevValue] = useState(value);

  // In view mode: reset editedValue when the canonical value is replaced by the parent
  // so Copy/Download return the new canonical content. In edit mode the editor is the
  // source of truth — don't discard the user's edits on a parent re-render. Callers
  // that need to reset the editor content in edit mode must remount via a React key.
  if (prevValue !== value) {
    setPrevValue(value);
    if (mode !== 'edit') {
      setEditedValue(null);
    }
  }

  const liveValue = editedValue ?? value;

  const handleChange = useCallback(
    (yaml: string) => {
      setEditedValue(yaml);
      onChange?.(yaml);
    },
    [onChange],
  );

  const showCopy = actions.includes('copy');
  const showDownload = actions.includes('download');
  const hasHeader = !!(title || extraActions || showCopy || showDownload);

  const rootStyle = useMemo(() => (typeof size === 'number' ? { height: `${size}px` } : undefined), [size]);

  return (
    <div
      className={cx(styles.root, {
        [styles.rootFill]: size === 'fill',
        [styles.rootContent]: size === 'content',
      })}
      style={rootStyle}
    >
      {hasHeader && (
        <Toolbar className={styles.header}>
          {title && <Title level="H5">{title}</Title>}
          <ToolbarSpacer />
          {extraActions}
          {showCopy && (
            <ToolbarButton
              icon="copy"
              text={t('buttons.copy')}
              design="Transparent"
              onClick={() => copyToClipboard(liveValue)}
            />
          )}
          {showDownload && (
            <ToolbarButton
              icon="download"
              text={t('buttons.download')}
              design="Transparent"
              onClick={() => downloadYamlFile(liveValue, filename)}
            />
          )}
        </Toolbar>
      )}
      <div className={styles.body}>
        <YamlCodeEditor
          value={value}
          filename={filename}
          mode={mode}
          schema={schema}
          onChange={handleChange}
          onValidityChange={onValidityChange}
        />
      </div>
    </div>
  );
}
