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

**152 files total migrated.** `type-check` and `lint` both pass at 0 errors/warnings.

---

## Usage counts (sorted by frequency)

| # | Component / export | Usages | Category | Status |
|---|-------------------|--------|----------|--------|
| 1 | `FlexBox` | 25 | Layout | ✅ done |
| 2 | `Icon` | 20 | Primitive | ✅ done |
| 3 | `Text` | 18 | Primitive | ✅ done |
| 4 | `BusyIndicator` | 16 | Feedback | ✅ done |
| 5 | `Dialog` | 13 | Overlay | Tier 3 |
| 5 | `Bar` | 13 | Layout | ✅ done |
| 7 | `Title` | 12 | Primitive | ✅ done |
| 7 | `Menu` | 12 | Navigation | Tier 3 |
| 7 | `MenuItem` | 12 | Navigation | Tier 3 |
| 10 | `Ui5CustomEvent` *(type)* | 11 | TS type | Tier 3 |
| 11 | `Label` | 9 | Primitive | ✅ done |
| 12 | `Select` + `Option` | 8+8 | Form | Tier 4 |
| 14 | `Panel` | 7 | Layout | ✅ done |
| 14 | `MessageStrip` | 7 | Feedback | ✅ done |
| 16 | `Toolbar` | 6 | Layout | ✅ done |
| 16 | `ResponsivePopover` | 6 | Overlay | Tier 3 |
| 16 | `Link` | 6 | Primitive | ✅ done |
| 19 | `Popover` | 5 | Overlay | Tier 3 |
| 19 | `MenuDomRef` *(type)* | 5 | TS type | Tier 3 |
| 19 | `Input` | 5 | Form | Tier 4 |
| 19 | `CheckBox` | 5 | Form | Tier 4 |
| 23 | `Tag` | 4 | Primitive | ✅ done |
| 23 | `SelectDomRef` *(type)* | 4 | TS type | Tier 4 |
| 23 | `MenuSeparator` | 4 | Navigation | Tier 3 |
| 23 | `InputDomRef` *(type)* | 4 | TS type | Tier 4 |
| 23 | `IllustratedMessage` | 4 | Feedback | Tier 5 |
| 23 | `Card` + `CardHeader` | 4+3 | Layout | ✅ done |
| 29 | `ToolbarSpacer` | 3 | Layout | ✅ done |
| 29 | `ToolbarButton` | 3 | Layout | ✅ done |
| 29 | `TabContainer` + `Tab` | 3+3 | Navigation | Tier 5 |
| 29 | `PopoverDomRef` *(type)* | 3 | TS type | Tier 3 |
| 29 | `ObjectStatus` | 3 | Display | Tier 2 remaining |
| 29 | `ObjectPageSection` | 3 | Layout | Tier 5 |
| 37 | `ObjectPageTitle` + `ObjectPage` | 2+2 | Layout | Tier 5 |
| 37 | `LinkDomRef` *(type)* | 2 | TS type | ✅ done (replaced with `HTMLAnchorElement`) |
| 37 | `FormGroup` + `Form` | 2+2 | Form | Tier 4 |
| 37 | `FlexBoxAlignItems` *(enum)* | 2 | TS type | ✅ done (part of FlexBox) |
| 37 | `AnalyticalTableColumnDefinition` *(type)* | 2 | TS type | Tier 5 |
| 45 | `VariantManagement` + `VariantItem` | 1+1 | Navigation | Tier 5 |
| 45 | `UI5WCSlotsNode` *(type)* | 1 | TS type | Tier 5 |
| 45 | `Token` | 1 | Form | Tier 4 |
| 45 | `Toast` | 1 | Feedback | Tier 2 remaining |
| 45 | `ThemeProvider` | 1 | Setup | — keep |
| 45 | `Theme` *(type)* | 1 | TS type | — keep |
| 45 | `SplitterLayout` + `SplitterElement` | 1+2 | Layout | Tier 5 |
| 45 | `RadioButton` | 1 | Form | Tier 4 |
| 45 | `ProgressIndicator` | 1 | Feedback | Tier 2 remaining |
| 45 | `MultiInput` + `MultiInputDomRef` | 1+1 | Form | Tier 4 |
| 45 | `MessageBox` / `MessageView` / `MessageItem` | 1+1+1 | Overlay | Tier 5 |
| 45 | `MessageBoxType` *(type)* | 1 | TS type | Tier 5 |
| 45 | `ListItemStandard` + `List` | 1+1 | List | Tier 2 remaining |
| 45 | `FlexBoxDirection` *(enum)* | 1 | TS type | ✅ done (part of FlexBox) |
| 45 | `CheckBoxDomRef` *(type)* | 1 | TS type | Tier 4 |
| 45 | `Breadcrumbs` | 1 | Navigation | Tier 2 remaining |
| 45 | `AvatarGroup` + `Avatar` | 1+1 | Display | Tier 2 remaining |

---

## Remaining refactor order

### Tier 2 remaining — Medium usage, contained behaviour

| Component | Usages | Notes |
|-----------|--------|-------|
| `ObjectStatus` | 3 | coloured status text with optional icon |
| `List` + `ListItemStandard` | 1+1 | basic list |
| `ProgressIndicator` | 1 | progress bar |
| `Toast` | 1 | ephemeral notification (we have a custom one already — check first) |
| `Breadcrumbs` | 1 | breadcrumb trail |
| `AvatarGroup` + `Avatar` | 1+1 | avatar display |

### Tier 3 — Overlay / keyboard-heavy

| Component | Usages | Notes |
|-----------|--------|-------|
| `Dialog` | 13 | modal — use `<dialog>` element or portal + focus trap |
| `Menu` + `MenuItem` + `MenuSeparator` | 12+12+4 | dropdown menu with keyboard nav |
| `ResponsivePopover` + `Popover` | 6+5 | positioned overlay (similar to our tooltip portal) |
| `Ui5CustomEvent` *(type)* | 11 | replace with `CustomEvent` or specific DOM event type |

### Tier 4 — Form controls

| Component | Usages | Notes |
|-----------|--------|-------|
| `Select` + `Option` | 8+8 | custom `<select>` or listbox |
| `Input` | 5 | styled `<input>` |
| `CheckBox` | 5 | styled `<input type="checkbox">` |
| `Form` + `FormGroup` | 2+2 | layout wrapper for form fields |
| `RadioButton` | 1 | styled `<input type="radio">` |
| `MultiInput` | 1 | tokenised input |
| `Token` | 1 | token chip (used inside `MultiInput`) |

### Tier 5 — Low usage / complex, low priority

| Component | Usages | Notes |
|-----------|--------|-------|
| `TabContainer` + `Tab` | 3+3 | tab widget with keyboard nav |
| `ObjectPage` / `ObjectPageSection` / `ObjectPageTitle` | 2+3+2 | complex page layout |
| `IllustratedMessage` | 4 | empty-state illustration wrapper |
| `AnalyticalTable` (via `AnalyticalTableColumnDefinition`) | 2 | virtualised data table — very complex |
| `MessageBox` / `MessageView` / `MessageItem` | 1+1+1 | structured error/message dialogs |
| `SplitterLayout` + `SplitterElement` | 1+2 | resizable split pane (we have a custom `Splitter` already) |
| `VariantManagement` + `VariantItem` | 1+1 | filter variant bar |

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
| `LinkDomRef` | `HTMLAnchorElement` | ✅ done |
| `InputDomRef` | `HTMLInputElement` | Tier 4 |
| `SelectDomRef` | `HTMLSelectElement` | Tier 4 |
| `CheckBoxDomRef` | `HTMLInputElement` | Tier 4 |
| `PopoverDomRef` | `HTMLElement` | Tier 3 |
| `MenuDomRef` | `HTMLElement` | Tier 3 |
| `MultiInputDomRef` | `HTMLElement` | Tier 4 |
| `Ui5CustomEvent` | `CustomEvent` or specific DOM event type | Tier 3 |
| `UI5WCSlotsNode` | `ReactNode` | Tier 5 |
| `FlexBoxAlignItems` / `FlexBoxDirection` | local enums in `src/components/Ui/FlexBox/` | ✅ done |
| `MessageBoxType` | local string union type | Tier 5 |
| `Theme` | keep — used by `ThemeProvider` | — |
