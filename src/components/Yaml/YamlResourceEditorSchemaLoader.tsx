import { FC } from 'react';

import { YamlViewer, YamlViewerProps } from './YamlViewer.tsx';
import Loading from '../Shared/Loading.tsx';
import {
  UseCustomResourceDefinitionQueryResult,
  useCustomResourceDefinitionQuery,
} from '../../hooks/useCustomResourceDefinitionQuery.ts';
import { useTranslation } from 'react-i18next';

interface YamlViewerSchemaLoaderProps extends YamlViewerProps {
  apiVersion: string;
  apiGroupName: string;
  kind?: string;
  crdQueryResult?: Pick<UseCustomResourceDefinitionQueryResult, 'schema' | 'isResolvingKind' | 'isLoadingSchema'>;
}

export const YamlResourceEditorSchemaLoader: FC<YamlViewerSchemaLoaderProps> = ({
  yamlString,
  filename,
  isEdit = false,
  onApply,
  apiGroupName,
  apiVersion,
  kind,
  height,
  hideToolbar,
  onValidityChange,
  onContentChange,
  crdQueryResult,
}) => {
  const { t } = useTranslation();
  // When a pre-fetched result is passed in, skip the internal query by omitting
  // `kind` so useApiResource's disabled flag fires and no request is made.
  const hookResult = useCustomResourceDefinitionQuery({
    kind: crdQueryResult ? undefined : kind,
    apiGroupName,
    apiVersion,
  });
  const { schema, isResolvingKind, isLoadingSchema } = crdQueryResult ?? hookResult;

  if (kind && isResolvingKind) {
    return (
      <Loading title={t('schemaLoader.resolvingTitle')} subtitle={t('schemaLoader.resolvingSubtitle', { kind })} />
    );
  }

  if (kind && isLoadingSchema) {
    return <Loading title={t('schemaLoader.schemaTitle')} subtitle={t('schemaLoader.schemaSubtitle', { kind })} />;
  }

  return (
    <YamlViewer
      schema={schema}
      yamlString={yamlString}
      filename={filename}
      isEdit={isEdit}
      height={height}
      hideToolbar={hideToolbar}
      onApply={onApply}
      onValidityChange={onValidityChange}
      onContentChange={onContentChange}
    />
  );
};
