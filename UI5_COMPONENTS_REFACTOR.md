# UI5 Web Components — Refactor Candidates

> **Context:** We're replacing UI5 web components (`@ui5/webcomponents-react`) with pure React/HTML
> local components, the same way we replaced `Button` in `src/components/Ui/Button/`.
>
> The goal is to eliminate the shadow DOM layer, gain full control over styling/behaviour,
> and enforce usage via ESLint `no-restricted-imports` (as already done for `Button`/`ToggleButton`).
>
> Each migrated component should live in `src/components/Ui/<ComponentName>/`, export its own
> props interface, and be backed by SAP CSS custom properties so theming still works.

**Source code reference:** https://github.com/UI5/webcomponents-react/ — use this to understand
the original component's props, behaviour, and CSS variables before writing the local replacement.

---

## Refactor strategy

Each component goes through the same steps we used for `Button`:

### 1. Study the original

Open the source at https://github.com/UI5/webcomponents-react/ and read:
- The props interface (what the component accepts)
- Which SAP CSS custom properties it consumes (`--sap*`, `--_ui5*`)
- Which HTML element it wraps under the hood

### 2. Create the local component

```
src/components/Ui/<ComponentName>/
  <ComponentName>.tsx        ← forwardRef, pure React, CSS module
  <ComponentName>.module.css ← SAP CSS variables, light + dark theme support
  index.ts                   ← re-exports
```

Rules:
- **No web components** — only native HTML elements + React
- **SAP CSS variables** for all colours, typography, spacing so the SAP Horizon theme still works
- Use `ThemingParameters` from `@ui5/webcomponents-react-base` for values not available as CSS variables
- Export a typed props interface (e.g. `FlexBoxProps`) so callers get autocomplete and type safety
- Match the original component's prop names where it makes sense — reduces churn at call sites
- Write a Cypress component test (`<ComponentName>.cy.tsx`) for any non-trivial behaviour

### 3. Migrate call sites

Replace every import of the UI5 component with the local one. The codemod pattern used for `Button`:
- Remove the name from the `@ui5/webcomponents-react` import line
- Add a local import from `src/components/Ui/<ComponentName>`
- Replace `*DomRef` types with native HTML element types (see table at the bottom of this file)

### 4. Add the ESLint guard

After the migration is complete and all call sites are updated, add an entry to the
`no-restricted-imports` rule in `eslint.config.js`:

```js
// eslint.config.js — inside the no-restricted-imports paths array
{
  name: '@ui5/webcomponents-react',
  importNames: ['FlexBox', 'FlexBoxProps', /* ... */],
  message: "Use FlexBox from 'src/components/Ui/FlexBox' instead of the UI5 web component.",
},
```

The rule runs at **error** level (the project uses `eslint --max-warnings 0`, so any warning
is also a build failure). The `message` field acts as the developer-facing hint pointing to
the correct import path. This matches the guard already in place for `Button`/`ToggleButton`.

### 5. Verify

```bash
npm run type-check   # 0 errors
npm run lint         # 0 errors / 0 warnings
```

---

## Progress

> **Summary (as of 2026-12-22):**
> - **~192 files migrated** out of ~257 total (excluding 1 keep file) — **~75% by file count**
> - **18 of 36 component families done** (excluding keep) — **50% by component group**
> - 66 files still import from `@ui5/webcomponents-react`; 65 of those need work, 1 (`main.tsx`) is kept
> - **5 active lint warnings** (`Icon` guard fires on 5 files not yet migrated — `ComponentsSelection.tsx`, `DragDropOverlay.tsx`, `YamlApplyDialog.tsx`, `CrossplaneProviderPicker.tsx`, `ResourceSearchBar.tsx`)
> - **ESLint guards missing** for `Dialog`, `Menu`/`MenuItem`/`MenuSeparator`, `Popover`, `Select`/`Option` — components are done but guards not yet added to `eslint.config.js`

### ✅ Done — Tier 1 (96 files migrated)

| Component | Local path | Notes |
|-----------|-----------|-------|
| `Button`, `ToggleButton` | `src/components/Ui/Button/` | GitHub-style tooltip portal, text-shadow fix |
| `FlexBox` + enums | `src/components/Ui/FlexBox/` | 25 call sites migrated, ESLint guard active |
| `Icon` | `src/components/Ui/Icon/` | inline SVG via `getIconDataSync`, design color variants |
| `Text` | `src/components/Ui/Text/` | `<span>` with SAP typography variables |
| `Title` + `TitleLevel` | `src/components/Ui/Title/` | `<h1>`–`<h6>`, `TitleLevel` guard covers old `@ui5/webcomponents` import too |
| `Label` | `src/components/Ui/Label/` | `<label>` with optional required asterisk |
| `BusyIndicator` | `src/components/Ui/BusyIndicator/` | spinner ring with delay support, wraps children |

### ✅ Done — Tier 2 (56 files migrated)

| Component | Local path | Notes |
|-----------|-----------|-------|
| `Bar` | `src/components/Ui/Bar/` | flex header/footer with start/middle/end slots, design variants |
| `MessageStrip` | `src/components/Ui/MessageStrip/` | info/positive/negative/critical with icon + close button |
| `Panel` | `src/components/Ui/Panel/` | collapsible with controlled (`collapsed`+`onToggle`) and uncontrolled modes |
| `Link` | `src/components/Ui/Link/` | `<a>` with Default/Subtle/Emphasized designs, role=button fallback |
| `Toolbar` + `ToolbarSpacer` + `ToolbarButton` | `src/components/Ui/Toolbar/` | flex toolbar, spacer, button wrapper |
| `Tag` | `src/components/Ui/Tag/` | badge/chip with colorScheme 1–10, interactive mode |
| `Card` + `CardHeader` | `src/components/Ui/Card/` | card with keyboard-accessible onClick, header with action slot |

### ✅ Done — Tier 3 + Tier 4 partial (~40 files migrated)

| Component | Local path | Notes |
|-----------|-----------|-------|
| `Dialog` | `src/components/Ui/Dialog/` | `<dialog>` element + portal + focus trap; `stretch` prop; per-instance `max-width` via `style` |
| `Menu` + `MenuItem` + `MenuSeparator` | `src/components/Ui/Menu/` | positioned dropdown, keyboard nav (↑↓ Enter Esc), portal |
| `Popover` (replaces `ResponsivePopover` too) | `src/components/Ui/Popover/` | positioned overlay via `createPortal`; needs explicit `font-family: var(--sapFontFamily)` |
| `Select` + `Option` | `src/components/Ui/Select/` | native `<select>` styled with SAP variables; `SelectDomRef` → `HTMLSelectElement` |

**~192 files total migrated.** ⚠️ `lint` currently fails (5 `Icon` import warnings, see summary above).

---

## Usage counts (sorted by frequency)

| # | Component / export | Usages | Category | Status |
|---|-------------------|--------|----------|--------|
| 1 | `FlexBox` | 25 | Layout | ✅ done |
| 2 | `Icon` | 20 | Primitive | ✅ done (5 files still use old import — lint warning active) |
| 3 | `Text` | 18 | Primitive | ✅ done |
| 4 | `BusyIndicator` | 16 | Feedback | ✅ done |
| 5 | `Dialog` | 13 | Overlay | ✅ done (ESLint guard missing) |
| 5 | `Bar` | 13 | Layout | ✅ done |
| 7 | `Title` | 12 | Primitive | ✅ done |
| 7 | `Menu` | 12 | Navigation | ✅ done (ESLint guard missing) |
| 7 | `MenuItem` | 12 | Navigation | ✅ done (ESLint guard missing) |
| 10 | `Ui5CustomEvent` *(type)* | 13 | TS type | Tier 3 remaining |
| 11 | `Label` | 9 | Primitive | ✅ done |
| 12 | `Input` | 10 | Form | Tier 4 |
| 12 | `CheckBox` | 10 | Form | Tier 4 |
| 14 | `Select` + `Option` | 8+8 | Form | ✅ done (ESLint guard missing) |
| 14 | `Panel` | 7 | Layout | ✅ done |
| 14 | `MessageStrip` | 7 | Feedback | ✅ done |
| 16 | `Toolbar` | 6 | Layout | ✅ done |
| 16 | `ResponsivePopover` | 6 | Overlay | ✅ done (absorbed into `Popover`) |
| 16 | `Link` | 6 | Primitive | ✅ done |
| 19 | `Popover` | 5 | Overlay | ✅ done (ESLint guard missing) |
| 19 | `MenuDomRef` *(type)* | 5 | TS type | ✅ done (replaced with `HTMLElement`) |
| 19 | `InputDomRef` *(type)* | 9 | TS type | Tier 4 |
| 23 | `Tag` | 4 | Primitive | ✅ done |
| 23 | `SelectDomRef` *(type)* | 4 | TS type | ✅ done (replaced with `HTMLSelectElement`) |
| 23 | `MenuSeparator` | 4 | Navigation | ✅ done (ESLint guard missing) |
| 23 | `ObjectStatus` | 4 | Display | Tier 2 remaining |
| 23 | `IllustratedMessage` | 5 | Feedback | Tier 5 |
| 23 | `Card` + `CardHeader` | 4+3 | Layout | ✅ done |
| 29 | `ToolbarSpacer` | 3 | Layout | ✅ done |
| 29 | `ToolbarButton` | 3 | Layout | ✅ done |
| 29 | `TabContainer` + `Tab` | 6+6 | Navigation | Tier 5 |
| 29 | `PopoverDomRef` *(type)* | 3 | TS type | ✅ done (replaced with `HTMLElement`) |
| 29 | `ObjectPageSection` | 3 | Layout | Tier 5 |
| 37 | `ObjectPageTitle` + `ObjectPage` | 2+2 | Layout | Tier 5 |
| 37 | `LinkDomRef` *(type)* | 3 | TS type | Tier 4 ⚠️ (was done, 3 usages crept back) |
| 37 | `FormGroup` + `Form` | 3+3 | Form | Tier 4 |
| 37 | `FlexBoxAlignItems` *(enum)* | 2 | TS type | ✅ done (part of FlexBox) |
| 37 | `AnalyticalTableColumnDefinition` *(type)* | 6 | TS type | Tier 5 |
| 45 | `VariantManagement` + `VariantItem` | 1+1 | Navigation | Tier 5 |
| 45 | `UI5WCSlotsNode` *(type)* | 1 | TS type | Tier 5 |
| 45 | `Token` | 2 | Form | Tier 4 |
| 45 | `Toast` | 1 | Feedback | Tier 2 remaining |
| 45 | `ThemeProvider` | 1 | Setup | — keep |
| 45 | `Theme` *(type)* | 1 | TS type | — keep |
| 45 | `SplitterLayout` + `SplitterElement` | 3+4 | Layout | Tier 5 |
| 45 | `RadioButton` | 1 | Form | Tier 4 |
| 45 | `ProgressIndicator` | 2 | Feedback | Tier 2 remaining |
| 45 | `MultiInput` + `MultiInputDomRef` | 2+2 | Form | Tier 4 |
| 45 | `SuggestionItem` | 1 | Form | Tier 4 (used inside `MultiInput`) |
| 45 | `MessageBox` / `MessageView` / `MessageItem` | 1+1+1 | Overlay | Tier 5 |
| 45 | `MessageBoxType` *(type)* | 1 | TS type | Tier 5 |
| 45 | `ListItemStandard` + `List` | 1+1 | List | Tier 2 remaining |
| 45 | `FlexBoxDirection` *(enum)* | 1 | TS type | ✅ done (part of FlexBox) |
| 45 | `CheckBoxDomRef` *(type)* | 1 | TS type | Tier 4 |
| 45 | `Breadcrumbs` | 1 | Navigation | Tier 2 remaining |
| 45 | `AvatarGroup` + `Avatar` | 1+1 | Display | Tier 2 remaining |

---

## Remaining refactor order

### Immediate — fix lint (5 warnings, blocks CI)

5 files import `Icon` from `@ui5/webcomponents-react` despite the ESLint guard being active:

| File | Fix |
|------|-----|
| `src/components/ComponentsSelection/ComponentsSelection.tsx` | replace with `import { Icon } from 'src/components/Ui/Icon'` |
| `src/components/DragDrop/DragDropOverlay.tsx` | same |
| `src/components/DragDrop/YamlApplyDialog.tsx` | same |
| `src/components/Shared/CrossplaneProviderPicker/CrossplaneProviderPicker.tsx` | same |
| `src/components/Shared/ResourceSearchBar.tsx` | same |

Also add ESLint guards for `Dialog`, `Menu`/`MenuItem`/`MenuSeparator`, `Popover`, `Select`/`Option` to `eslint.config.js`.

### Tier 2 remaining — Medium usage, contained behaviour

| Component | Usages | Notes |
|-----------|--------|-------|
| `ObjectStatus` | 4 | coloured status text with optional icon |
| `List` + `ListItemStandard` | 1+1 | basic list |
| `ProgressIndicator` | 2 | progress bar |
| `Toast` | 1 | ephemeral notification (we have a custom one already — check first) |
| `Breadcrumbs` | 1 | breadcrumb trail |
| `AvatarGroup` + `Avatar` | 1+1 | avatar display |

### Tier 3 remaining

| Component | Usages | Notes |
|-----------|--------|-------|
| `Ui5CustomEvent` *(type)* | 13 | replace with `CustomEvent<T>` or a specific DOM event type inline |

### Tier 4 — Form controls

| Component | Usages | Notes |
|-----------|--------|-------|
| `Input` + `InputDomRef` | 10+9 | styled `<input>` |
| `CheckBox` + `CheckBoxDomRef` | 10+1 | styled `<input type="checkbox">` |
| `Form` + `FormGroup` | 3+3 | layout wrapper for form fields |
| `RadioButton` | 1 | styled `<input type="radio">` |
| `MultiInput` + `MultiInputDomRef` + `SuggestionItem` + `Token` | 2+2+1+2 | tokenised input |
| `LinkDomRef` *(type)* | 3 | replace with `HTMLAnchorElement` (3 usages crept back after Tier 1) |

### Tier 5 — Low usage / complex, low priority

| Component | Usages | Notes |
|-----------|--------|-------|
| `TabContainer` + `Tab` | 6+6 | tab widget with keyboard nav |
| `ObjectPage` / `ObjectPageSection` / `ObjectPageTitle` | 2+3+2 | complex page layout |
| `IllustratedMessage` | 5 | empty-state illustration wrapper |
| `AnalyticalTable` (via `AnalyticalTableColumnDefinition`) | 6 | virtualised data table — very complex |
| `MessageBox` / `MessageView` / `MessageItem` | 1+1+1 | structured error/message dialogs |
| `SplitterLayout` + `SplitterElement` | 3+4 | resizable split pane (we have a custom `Splitter` already) |
| `VariantManagement` + `VariantItem` | 1+1 | filter variant bar |
| `UI5WCSlotsNode` *(type)* | 1 | replace with `ReactNode` |

### Keep as-is

| Component | Reason |
|-----------|--------|
| `ThemeProvider` | Required for SAP Horizon theme bootstrap — not a UI component |
| `Theme` *(type)* | Thin type alias, no behaviour |

---

## TS types / DomRefs — handling strategy

After migrating a component, replace its `*DomRef` type with the native HTML element:

| Old | Replacement | Status |
|-----|------------|--------|
| `ButtonDomRef` | `HTMLButtonElement` | ✅ done |
| `LinkDomRef` | `HTMLAnchorElement` | ⚠️ 3 usages crept back — Tier 4 |
| `InputDomRef` | `HTMLInputElement` | Tier 4 |
| `SelectDomRef` | `HTMLSelectElement` | ✅ done |
| `CheckBoxDomRef` | `HTMLInputElement` | Tier 4 |
| `PopoverDomRef` | `HTMLElement` | ✅ done |
| `MenuDomRef` | `HTMLElement` | ✅ done |
| `MultiInputDomRef` | `HTMLElement` | Tier 4 |
| `Ui5CustomEvent` | `CustomEvent<T>` or specific DOM event type | Tier 3 remaining |
| `UI5WCSlotsNode` | `ReactNode` | Tier 5 |
| `FlexBoxAlignItems` / `FlexBoxDirection` | local enums in `src/components/Ui/FlexBox/` | ✅ done |
| `MessageBoxType` | local string union type | Tier 5 |
| `Theme` | keep — used by `ThemeProvider` | — |
