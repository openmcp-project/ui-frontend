// ***********************************************************
// This example support/component.ts is processed and
// loaded automatically before your test files.
//
// This is a great place to put global configuration and
// behavior that modifies Cypress.
//
// You can change the location of this file or turn off
// automatically serving support files with the
// 'supportFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/configuration
// ***********************************************************

import '@ui5/webcomponents-react/dist/Assets.js';
import { ThemeProvider } from '@ui5/webcomponents-react';

// Alternatively you can use CommonJS syntax:
// require('./commands')
import { mount } from 'cypress/react';
// Import commands.js using ES2015 syntax:
import './commands';
import { FrontendConfigContext } from '../../src/context/FrontendConfigContext';
import { mockedFrontendConfig } from '../../src/utils/testing';
import { ToastProvider } from '../../src/context/ToastContext.tsx';
import { configureMonaco } from '../../src/lib/monaco';

// Initialize Monaco Editor for Cypress tests
configureMonaco();

// Known race conditions during test teardown / module loading.
Cypress.on('uncaught:exception', (err) => {
  if (
    // Vite/dynamic-import failures during component teardown or lazy loading
    err.message.includes('Failed to fetch dynamically imported module') ||
    // Network requests cancelled on component unmount — legitimate teardown noise
    err.message.includes('Canceled') ||
    err.name === 'Canceled' ||
    (err.stack ?? '').includes('Delayer.cancel') ||
    (err.stack ?? '').includes('WordHighlighter') ||
    // Monaco diff editor web worker unavailable in Cypress — the diff worker cannot run
    // in jsdom so WorkerBasedDocumentDiffProvider rejects its promise; this is a no-op
    // in tests since the editor still renders the YAML text without the diff decoration.
    err.message.includes('no diff result available') ||
    // UI5 slot validation checks `instanceof HTMLElement` across iframe boundaries in Cypress.
    // Our custom Icon renders as SVG (SVGElement ≠ HTMLElement), causing this error when
    // passed to UI5 component icon slots. Works correctly in production (same frame).
    err.message.includes('The element is not of type function HTMLElement')
  ) {
    return false;
  }
});

// Augment the Cypress namespace to include type definitions for
// your custom command.
// Alternatively, can be defined in cypress/support/component.d.ts
// with a <reference path="./component" /> at the top of your spec.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      mount: typeof mount;
    }
  }
}

Cypress.Commands.add('mount', (component, options) => {
  return mount(
    <ThemeProvider>
      <ToastProvider>
        <FrontendConfigContext value={mockedFrontendConfig}>{component}</FrontendConfigContext>
      </ToastProvider>
    </ThemeProvider>,
    options,
  );
});
