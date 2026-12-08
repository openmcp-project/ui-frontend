import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { parseDocument } from 'yaml';
import * as monaco from 'monaco-editor';

export interface YamlValidity {
  parseOk: boolean;
  schemaErrorCount: number;
  schemaStale?: boolean;
}

export function useYamlValidity(editorContent: string, modelUri: monaco.Uri | null): YamlValidity {
  const [schemaErrorCount, setSchemaErrorCount] = useState(0);
  const schemaErrorCountRef = useRef(schemaErrorCount);

  // Track the last content that monaco-yaml has fully re-validated.
  // `validatedContent` lags `editorContent` by up to 800ms while the user is
  // typing; `schemaStale` is true during that window and can be used by callers
  // to gate actions until schema validation has caught up with the latest content
  // (e.g. ClusterRoleDialog gates its Apply button on this flag).
  const [validatedContent, setValidatedContent] = useState(editorContent);

  useEffect(() => {
    const timer = setTimeout(() => setValidatedContent(editorContent), 800);
    return () => clearTimeout(timer);
  }, [editorContent]);

  const schemaStale = editorContent !== validatedContent;

  const recomputeSchemaErrors = useCallback(() => {
    if (!modelUri) return;
    const markers = monaco.editor.getModelMarkers({ resource: modelUri });
    const errors = markers.filter((m) => m.severity === monaco.MarkerSeverity.Error);
    if (errors.length !== schemaErrorCountRef.current) {
      schemaErrorCountRef.current = errors.length;
      setSchemaErrorCount(errors.length);
    }
  }, [modelUri]);

  // Listen for marker changes on the model.
  useEffect(() => {
    if (!modelUri) return;
    const disposable = monaco.editor.onDidChangeMarkers((uris) => {
      if (uris.some((u) => u.toString() === modelUri.toString())) {
        recomputeSchemaErrors();
      }
    });
    return () => disposable.dispose();
  }, [modelUri, recomputeSchemaErrors]);

  // Compute parse validity.
  let parseOk = true;
  try {
    const doc = parseDocument(editorContent);
    parseOk = !doc.errors || doc.errors.length === 0;
  } catch {
    parseOk = false;
  }

  return useMemo(() => ({ parseOk, schemaErrorCount, schemaStale }), [parseOk, schemaErrorCount, schemaStale]);
}
