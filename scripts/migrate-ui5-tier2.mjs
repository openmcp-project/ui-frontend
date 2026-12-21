#!/usr/bin/env node
/**
 * Codemod: migrate UI5 Tier-2 component imports to local replacements.
 *
 * Migrates:
 *   @ui5/webcomponents-react → Bar, MessageStrip, Panel, Link,
 *                              Toolbar, ToolbarSpacer, ToolbarButton,
 *                              Tag, Card, CardHeader
 *
 * Usage: node scripts/migrate-ui5-tier2.mjs
 */

import { readFileSync, writeFileSync } from 'fs';
import { globSync } from 'glob';

// Map: import-name → local package path
const MIGRATIONS = {
  Bar: 'src/components/Ui/Bar',
  MessageStrip: 'src/components/Ui/MessageStrip',
  Panel: 'src/components/Ui/Panel',
  Link: 'src/components/Ui/Link',
  Toolbar: 'src/components/Ui/Toolbar',
  ToolbarSpacer: 'src/components/Ui/Toolbar',
  ToolbarButton: 'src/components/Ui/Toolbar',
  Tag: 'src/components/Ui/Tag',
  Card: 'src/components/Ui/Card',
  CardHeader: 'src/components/Ui/Card',
};

const SOURCE_PKG = '@ui5/webcomponents-react';

const files = globSync('src/**/*.{ts,tsx}', { cwd: process.cwd() });
let migratedFiles = 0;

for (const file of files) {
  const original = readFileSync(file, 'utf8');
  let content = original;

  // Find the UI5 import line
  const importRegex = /^import\s*\{([^}]+)\}\s*from\s*['"]@ui5\/webcomponents-react['"]\s*;?$/m;
  const match = content.match(importRegex);
  if (!match) continue;

  const allNames = match[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const toMigrate = allNames.filter((n) => MIGRATIONS[n]);
  if (toMigrate.length === 0) continue;

  const toKeep = allNames.filter((n) => !MIGRATIONS[n]);

  // Group migrated names by target path
  const byTarget = {};
  for (const name of toMigrate) {
    const target = MIGRATIONS[name];
    byTarget[target] = byTarget[target] ?? [];
    byTarget[target].push(name);
  }

  // Build replacement: keep the original line (possibly trimmed) + new local imports
  let replacement = '';
  if (toKeep.length > 0) {
    if (toKeep.length === 1) {
      replacement = `import { ${toKeep[0]} } from '${SOURCE_PKG}';`;
    } else {
      replacement = `import {\n  ${toKeep.join(',\n  ')},\n} from '${SOURCE_PKG}';`;
    }
    replacement += '\n';
  }

  // Compute relative path from the file's directory to the target
  const fileDir = file.replace(/\/[^/]+$/, '');
  for (const [target, names] of Object.entries(byTarget)) {
    const rel = relPath(fileDir, target);
    if (names.length === 1) {
      replacement += `import { ${names[0]} } from '${rel}';`;
    } else {
      replacement += `import {\n  ${names.join(',\n  ')},\n} from '${rel}';`;
    }
    replacement += '\n';
  }

  replacement = replacement.trimEnd();
  content = content.replace(match[0], replacement);

  if (content !== original) {
    writeFileSync(file, content, 'utf8');
    migratedFiles++;
    console.log(`  migrated: ${file}`);
  }
}

console.log(`\nDone. ${migratedFiles} files updated.`);

// ─── helpers ────────────────────────────────────────────────────────────────

function relPath(fromDir, toPath) {
  const from = fromDir.split('/');
  const to = toPath.split('/');

  let i = 0;
  while (i < from.length && i < to.length && from[i] === to[i]) i++;

  const ups = from.length - i;
  const downs = to.slice(i);

  const rel = [...Array(ups).fill('..'), ...downs].join('/');
  return rel.startsWith('.') ? rel : `./${rel}`;
}
