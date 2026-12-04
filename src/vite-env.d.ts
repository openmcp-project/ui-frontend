/// <reference types="vite/client" />

// monaco-editor ships yaml.js as a plain JS file without a companion .d.ts.
// This declaration gives TypeScript the shape it needs to type-check the
// static import in src/components/Yaml/monaco/setup.ts.
declare module 'monaco-editor/languages/definitions/yaml/yaml' {
  import type * as monaco from 'monaco-editor';
  export const language: monaco.languages.IMonarchLanguage;
  export const conf: monaco.languages.LanguageConfiguration;
}
