#!/usr/bin/env node
// Codemod: migrate FlexBox, Icon, Text, Title, Label, BusyIndicator from UI5 to local components
import { readFileSync, writeFileSync } from 'fs';
import { globSync } from 'fs';
import path from 'path';

const SRC_ROOT = new URL('../src', import.meta.url).pathname;

// Which names to pull from @ui5/webcomponents-react → local path
const UI5_REACT_MIGRATIONS = {
  FlexBox: 'components/Ui/FlexBox',
  FlexBoxAlignItems: 'components/Ui/FlexBox',
  FlexBoxDirection: 'components/Ui/FlexBox',
  FlexBoxJustifyContent: 'components/Ui/FlexBox',
  FlexBoxWrap: 'components/Ui/FlexBox',
  Icon: 'components/Ui/Icon',
  Text: 'components/Ui/Text',
  Title: 'components/Ui/Title',
  Label: 'components/Ui/Label',
  BusyIndicator: 'components/Ui/BusyIndicator',
};

// TitleLevel is imported from @ui5/webcomponents/dist/types/TitleLevel.js
const TITLE_LEVEL_OLD = "@ui5/webcomponents/dist/types/TitleLevel.js";
const TITLE_LEVEL_LOCAL = 'components/Ui/Title';

function relPath(fromFile, localPath) {
  const from = path.dirname(fromFile);
  const to = path.join(SRC_ROOT, localPath);
  let rel = path.relative(from, to);
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}

function processFile(filePath) {
  let src = readFileSync(filePath, 'utf8');
  const original = src;

  // ── 1. Migrate @ui5/webcomponents-react imports ──────────────────────────
  const ui5ReactRegex = /^(import\s*\{)([^}]+)(\}\s*from\s*['"]@ui5\/webcomponents-react['"]\s*;?)/m;
  let match;
  // Handle multiple import lines from the same package (unlikely but safe)
  while ((match = src.match(ui5ReactRegex))) {
    const names = match[2]
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const toMigrate = names.filter(n => {
      const base = n.replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
      return UI5_REACT_MIGRATIONS[base];
    });
    const toKeep = names.filter(n => !toMigrate.includes(n));

    if (toMigrate.length === 0) break;

    // Remove migrated names from original import (or remove the entire line)
    if (toKeep.length === 0) {
      src = src.replace(match[0], '');
    } else {
      const newImport = `${match[1]}${toKeep.join(', ')}${match[3]}`;
      src = src.replace(match[0], newImport);
    }

    // Group migrated names by target path
    const byTarget = {};
    for (const n of toMigrate) {
      const isType = n.startsWith('type ');
      const base = n.replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
      const target = UI5_REACT_MIGRATIONS[base];
      if (!byTarget[target]) byTarget[target] = [];
      byTarget[target].push(isType ? `type ${base}` : base);
    }

    // Build new import statements
    const newImports = Object.entries(byTarget).map(([target, names]) => {
      const rel = relPath(filePath, target);
      return `import { ${names.join(', ')} } from '${rel}';`;
    });

    // Insert new imports after the last existing import block
    // Simple approach: insert right after the removed/modified line
    const insertAfter = "import ";
    const insertPos = src.lastIndexOf('\nimport ');
    if (insertPos !== -1) {
      const lineEnd = src.indexOf('\n', insertPos + 1);
      src = src.slice(0, lineEnd + 1) + newImports.join('\n') + '\n' + src.slice(lineEnd + 1);
    } else {
      src = newImports.join('\n') + '\n' + src;
    }
  }

  // ── 2. Migrate TitleLevel from @ui5/webcomponents ───────────────────────
  const titleLevelRegex = new RegExp(
    `import\\s+(?:type\\s+)?TitleLevel\\s+from\\s+['"]${TITLE_LEVEL_OLD.replace(/\//g, '\\/')}['"]\\s*;?`,
    'g'
  );
  if (titleLevelRegex.test(src)) {
    src = src.replace(titleLevelRegex, '');
    // Add local import
    const rel = relPath(filePath, TITLE_LEVEL_LOCAL);
    const insertPos = src.lastIndexOf('\nimport ');
    if (insertPos !== -1) {
      const lineEnd = src.indexOf('\n', insertPos + 1);
      const newImport = `import { TitleLevel } from '${rel}';\n`;
      src = src.slice(0, lineEnd + 1) + newImport + src.slice(lineEnd + 1);
    } else {
      src = `import { TitleLevel } from '${rel}';\n` + src;
    }
  }

  // ── 3. Clean up double blank lines ───────────────────────────────────────
  src = src.replace(/\n{3,}/g, '\n\n');

  if (src !== original) {
    writeFileSync(filePath, src, 'utf8');
    return true;
  }
  return false;
}

// Find all tsx/ts files in src
const files = globSync(`${SRC_ROOT}/**/*.{tsx,ts}`, { ignore: [`${SRC_ROOT}/types/__generated__/**`] });

let changed = 0;
for (const file of files) {
  if (processFile(file)) {
    console.log('  migrated:', path.relative(SRC_ROOT, file));
    changed++;
  }
}
console.log(`\nDone. ${changed} files updated.`);
