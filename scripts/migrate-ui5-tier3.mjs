#!/usr/bin/env node
/**
 * Codemod: migrate UI5 Dialog, Menu, MenuItem, MenuSeparator, Select, Option,
 * Popover, ResponsivePopover, PopoverDomRef, MenuDomRef, SelectDomRef imports
 * to local Ui/ components.
 *
 * Run: node scripts/migrate-ui5-tier3.mjs
 */

import { readFileSync, writeFileSync } from 'fs';
import { globSync } from 'glob';

const SRC = 'src';

// Map: UI5 export name → { localPath (relative to src/), newName (if renamed) }
const COMPONENT_MAP = {
  Dialog: { path: 'components/Ui/Dialog' },
  Menu: { path: 'components/Ui/Menu' },
  MenuItem: { path: 'components/Ui/Menu' },
  MenuSeparator: { path: 'components/Ui/Menu' },
  MenuDomRef: { path: 'components/Ui/Menu', newName: 'MenuHandle' },
  Select: { path: 'components/Ui/Select' },
  Option: { path: 'components/Ui/Select' },
  SelectDomRef: { path: 'components/Ui/Select', newName: 'SelectHandle' },
  Popover: { path: 'components/Ui/Popover' },
  ResponsivePopover: { path: 'components/Ui/Popover' },
  PopoverDomRef: { path: 'components/Ui/Popover', newName: 'PopoverHandle' },
};

// Which names are type-only (DomRef replacements)
const TYPE_ONLY = new Set(['MenuDomRef', 'SelectDomRef', 'PopoverDomRef']);

const files = globSync(`${SRC}/**/*.{ts,tsx}`, { ignore: ['**/__generated__/**', '**/node_modules/**'] });

let changed = 0;

for (const filePath of files) {
  const original = readFileSync(filePath, 'utf8');
  let content = original;

  // Find the UI5 import line and extract names
  const ui5ImportRegex = /^import\s+\{([^}]+)\}\s+from\s+'@ui5\/webcomponents-react';?/m;
  const match = content.match(ui5ImportRegex);
  if (!match) continue;

  const importBody = match[1];
  // Parse imported names (handle "type X", "X as Y", etc.)
  const importedNames = importBody
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // Separate our targets from the rest
  const toMigrate = [];
  const remaining = [];

  for (const name of importedNames) {
    // Strip "type " prefix, handle "X as Y"
    const isTypeOnly = name.startsWith('type ');
    const bare = name.replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
    if (COMPONENT_MAP[bare]) {
      toMigrate.push({ raw: name, bare, isTypeOnly });
    } else {
      remaining.push(name);
    }
  }

  if (toMigrate.length === 0) continue;

  // Build new UI5 import (or remove entirely)
  let newContent = content;

  if (remaining.length === 0) {
    // Remove the entire UI5 import line
    newContent = newContent.replace(ui5ImportRegex, '');
  } else {
    // Replace with remaining names only
    const newImport = `import { ${remaining.join(', ')} } from '@ui5/webcomponents-react';`;
    newContent = newContent.replace(ui5ImportRegex, newImport);
  }

  // Calculate relative path from filePath to src/components/Ui/...
  const fileDir = filePath.replace(/\/[^/]+$/, '');
  function relPath(targetPath) {
    // targetPath is like "components/Ui/Dialog"
    const absTarget = `${SRC}/${targetPath}`;
    const parts = fileDir.split('/');
    const targetParts = absTarget.split('/');
    // Find relative path
    const rel = [];
    let i = 0;
    while (i < parts.length && i < targetParts.length && parts[i] === targetParts[i]) i++;
    for (let j = i; j < parts.length; j++) rel.push('..');
    for (let j = i; j < targetParts.length; j++) rel.push(targetParts[j]);
    const result = rel.join('/');
    return result.startsWith('.') ? result : './' + result;
  }

  // Group by local path
  const byPath = new Map();
  for (const { raw, bare, isTypeOnly } of toMigrate) {
    const mapping = COMPONENT_MAP[bare];
    const localPath = relPath(mapping.path);
    if (!byPath.has(localPath)) byPath.set(localPath, []);
    const newName = mapping.newName ?? bare;
    const isType = isTypeOnly || TYPE_ONLY.has(bare);
    // Build import specifier
    const specifier = bare !== newName ? `${newName}` : newName; // rename: "MenuHandle" (was "MenuDomRef")
    // If original had "type " prefix or it's a DomRef, add "type"
    const withType = isType ? `type ${specifier}` : specifier;
    byPath.get(localPath).push(withType);
  }

  // Add new local imports after the last existing import
  const newImports = [...byPath.entries()]
    .map(([path, names]) => `import { ${names.join(', ')} } from '${path}';`)
    .join('\n');

  // Insert after the UI5 import block (or at start of imports)
  // Find position after last import that was processed
  const afterUi5 = newContent.search(/\n(?!import\s)/m);
  // Actually: insert the new local imports right after the UI5 import line position
  // Find first non-import, non-blank line
  const importSectionEnd = (() => {
    const lines = newContent.split('\n');
    let lastImportLine = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trimStart().startsWith('import ')) lastImportLine = i;
    }
    return lastImportLine;
  })();

  if (importSectionEnd >= 0) {
    const lines = newContent.split('\n');
    lines.splice(importSectionEnd + 1, 0, newImports);
    newContent = lines.join('\n');
  } else {
    newContent = newImports + '\n' + newContent;
  }

  // Replace renamed types in the file body (MenuDomRef → MenuHandle etc.)
  for (const { bare } of toMigrate) {
    const mapping = COMPONENT_MAP[bare];
    if (mapping.newName && mapping.newName !== bare) {
      const re = new RegExp(`\\b${bare}\\b`, 'g');
      newContent = newContent.replace(re, mapping.newName);
    }
  }

  // Clean up double blank lines
  newContent = newContent.replace(/\n{3,}/g, '\n\n');

  if (newContent !== original) {
    writeFileSync(filePath, newContent, 'utf8');
    console.log(`  migrated: ${filePath}`);
    changed++;
  }
}

console.log(`\nDone. ${changed} files updated.`);
