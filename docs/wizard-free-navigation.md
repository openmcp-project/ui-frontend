# Wizard Free Navigation — UX Design & Implementation Guide

## Kontekst

Kreatory **Create / Edit Control Plane** (V1 i V2) używają komponentu `ui5-wizard` z krokami nawigowanymi przez ikony na górze. Aktualnie kroki są `disabled` do momentu przejścia przez nie po kolei. Chcemy:

1. Umożliwić **swobodne przeskakiwanie** między krokami,
2. Uruchamiać **walidację bieżącego kroku** przy próbie wyjścia do przodu,
3. Wizualnie **sygnalizować błędy na ikonie kroku** w nagłówku, żeby użytkownik wiedział, gdzie ich szukać.

---

## Część 1 — Perspektywa UX Designera

### Problemy z aktualnym rozwiązaniem

| Problem | Wpływ na użytkownika |
|---|---|
| Kroki są `disabled` do momentu odwiedzenia | Użytkownik nie może ocenić zakresu pracy przed jej rozpoczęciem |
| Brak wskaźnika błędu na ikonie kroku | Po błędzie użytkownik nie wie, który krok go zawiera |
| Edit mode + create mode mają tę samą blokadę | W edit mode dane są już wypełnione — blokada jest zbędna i frustrująca |
| Powrót do poprzedniego kroku nie kasuje błędów | Błędy z poprzednich kroków „znikają" bez potwierdzenia naprawy |

### Zasady projektowe (SAP Fiori + powszechna praktyka enterprise UX)

**1. Zasada swobodnej orientacji (Freedom of Navigation)**
Użytkownik musi w każdej chwili wiedzieć: *gdzie jestem, gdzie byłem, gdzie są problemy*. Blokowanie kroków uniemożliwia to rozpoznanie.

**2. Zasada nie-blokowania powrotu (Non-blocking Backward Navigation)**
Cofnięcie nigdy nie powinno wymagać walidacji. Użytkownik ma prawo zmienić zdanie bez konsekwencji.

**3. Zasada kontekstowej walidacji (Contextual Validation)**
Błędy pokazujemy w momencie, kiedy są trafne — nie przy wejściu na krok, lecz przy próbie *opuszczenia* go w kierunku kolejnych kroków.

**4. Zasada widoczności błędów (Error Visibility)**
Jeśli użytkownik przeskoczył przez kroki z błędami, ikona kroku musi komunikować stan „zawiera błędy". Użytkownik nie może zgadywać, gdzie coś poprawić.

**5. Zasada jednego źródła prawdy (Single Source of Truth)**
Formularz to jeden obiekt RHF. Każdy krok to „widok" na podzbiór pól. Walidacja odbywa się na poziomie pól, nie kroków.

### Stany ikony kroku (Step States)

```
┌────────────────────────────────────────────────────────┐
│  Stan           │  Ikona              │  Opis           │
├─────────────────┼─────────────────────┼─────────────────┤
│  not-visited    │  Oryginalna ikona   │  Nie odwiedzony │
│  valid          │  ✓ (accept)         │  Odwiedzony,    │
│                 │                     │  poprawny        │
│  error          │  ✗ (error)          │  Zawiera błędy  │
│  active         │  Oryginalna ikona   │  Aktualnie aktywny│
└────────────────────────────────────────────────────────┘
```

UI5 `WizardStep` nie ma natywnego „error state". Symulujemy go przez:
- dynamiczną zmianę `icon` na SAP icon `error` lub `status-critical`
- `subtitleText` z krótkim komunikatem np. `"Uzupełnij wymagane pola"`

### Reguły nawigacji

```
        BACKWARD         │         FORWARD
─────────────────────────┼──────────────────────────────────
 Zawsze dozwolone        │  Uruchamia walidację bieżącego
 Bez walidacji           │  kroku przed przejściem
                         │
                         │  Sukces → przejdź do celu
                         │  Błąd   → zostań, pokaż błędy
                         │           inline + oznacz ikonę
                         │
                         │  Wyjątek: kliknięcie ikony kroku
                         │  = "miękka" nawigacja (patrz niżej)
```

#### Dwa scenariusze nawigacji w przód

**A. Przycisk „Next"** — nawigacja liniowa do kolejnego kroku:
- Waliduj bieżący krok
- Jeśli błędy → zostań, pokaż błędy inline, zaktualizuj ikonę
- Jeśli OK → przejdź do następnego kroku

**B. Kliknięcie ikony dowolnego kroku** — nawigacja swobodna:
- Waliduj bieżący krok (żeby zaktualizować stan ikony)
- Niezależnie od wyniku: przejdź do wybranego kroku
- Ikona bieżącego kroku zostaje zaktualizowana (valid lub error)
- Użytkownik widzi, że poprzedni krok ma problem i może do niego wrócić

> **Uzasadnienie:** Blokowanie swobodnej nawigacji na kliknięcie ikony frustruje użytkownika, który
> świadomie chce przejrzeć późniejszy krok (np. Summarize). SAP Fiori Design Guidelines 
> dla wzorca "Smart Wizard" zalecają umożliwienie przejścia z zachowaniem wskaźnika błędu.

### Scenariusz Edit Mode

W trybie edycji formularz jest już wstępnie wypełniony danymi z backendu. Wszystkie kroki powinny być dostępne natychmiast — bez konieczności przechodzenia przez nie po kolei. Błędy mogą się pojawić tylko jeśli użytkownik zmodyfikuje pole na gorsze.

### Mapowanie kroków do pól formularza

```
Krok              │  Pola RHF (errors.*)                  │  Stan extra
──────────────────┼───────────────────────────────────────┼──────────────────
metadata          │  name, displayName,                   │  –
                  │  chargingTarget, chargingTargetType    │
──────────────────┼───────────────────────────────────────┼──────────────────
members           │  members                              │  hasNoAssignedMembers
──────────────────┼───────────────────────────────────────┼──────────────────
componentSelection│  –                                    │  (services state)
──────────────────┼───────────────────────────────────────┼──────────────────
supportInfo (V2)  │  supportLandscape, supportServiceIds, │  –
                  │  supportSecurityContacts,             │
                  │  supportOpsContacts                   │
──────────────────┼───────────────────────────────────────┼──────────────────
summarize         │  –  (read-only review)                │  –
──────────────────┼───────────────────────────────────────┼──────────────────
success           │  –                                    │  –
```

### Komunikaty błędów na ikonie (copy)

Ikona samodzielnie sygnalizuje błąd kolorem/kształtem (error icon). Opcjonalny `subtitleText`:

| Krok | Sugerowany subtitleText przy błędzie |
|---|---|
| metadata | `"Uzupełnij wymagane pola"` → `t('wizard.stepError.requiredFields')` |
| members | `"Brak przypisanego członka"` → `t('wizard.stepError.noMember')` |
| componentSelection | (brak wymaganych pól w V2; V1: `"Brak wersji komponentu"`) |

### Dostępność (a11y)

- Zmiana ikony na `error` zmienia ARIA tooltip na step progress indicator
- `subtitleText` jest czytany przez screen readery
- Kolejność fokusowania pozostaje sekwencyjna (1→2→3...), niezależnie od odwiedzania

---

## Część 2 — Instrukcja implementacji

### Strategia

1. **Usuń `disabled` ze wszystkich kroków** (poza `success`, który jest zawsze locked do czasu zapisu)
2. **Oblicz stan każdego kroku** (`valid | error | not-visited`) na podstawie `formState.errors` i flag biznesowych
3. **Zaktualizuj `icon` i `subtitleText`** każdego `WizardStep` dynamicznie
4. **Zmodyfikuj `handleStepChange`** — przy przejściu w przód uruchom trigger walidacji dla pól bieżącego kroku
5. **Zmodyfikuj `onNextClick`** — przy wyjściu w przód zwaliduj krok (bez zmiany — `handleSubmit` robi to dla `metadata`, reszta wymaga `trigger()`)
6. Przycisk Next zachowuje blokadę na kroce `metadata` (RHF `handleSubmit`), reszta kroków: nie blokuj, ale aktualizuj ikony

### Wymagane zmiany — V2 (`CreateControlPlaneV2WizardContainer.tsx`)

#### Krok 1 — Importuj `trigger` z `useForm`

```ts
const {
  register,
  handleSubmit,
  resetField,
  setValue,
  reset,
  watch,
  getValues,
  control,
  trigger,  // ← dodaj
  formState: { errors, isValid, isDirty, touchedFields },
} = useForm<CreateDialogProps>({ ... });
```

#### Krok 2 — Zdefiniuj pola per krok

```ts
const stepFields: Record<WizardStepType, (keyof CreateDialogProps)[]> = {
  metadata: ['name', 'displayName', 'chargingTarget', 'chargingTargetType'],
  members: ['members'],
  componentSelection: [],
  supportInfo: ['supportLandscape', 'supportServiceIds', 'supportSecurityContacts', 'supportOpsContacts'],
  summarize: [],
  success: [],
};
```

#### Krok 3 — Oblicz stany kroków

```ts
const stepHasError = useCallback(
  (step: WizardStepType): boolean => {
    if (step === 'members') {
      return !!errors.members || hasNoAssignedMembers;
    }
    return stepFields[step].some((field) => !!errors[field]);
  },
  [errors, hasNoAssignedMembers],
);

// Krok był "odwiedzony" jeśli user kiedykolwiek go aktywował
const [visitedSteps, setVisitedSteps] = useState<Set<WizardStepType>>(
  new Set(isEditMode ? wizardStepOrder.filter((s) => s !== 'success') : ['metadata']),
);

const getStepIcon = useCallback(
  (step: WizardStepType, defaultIcon: string): string => {
    if (step === selectedStep) return defaultIcon;         // aktywny → oryginalna ikona
    if (!visitedSteps.has(step)) return defaultIcon;      // nie odwiedzony → oryginalna ikona
    return stepHasError(step) ? 'error' : 'accept';       // odwiedzony → valid lub error
  },
  [selectedStep, visitedSteps, stepHasError],
);

const getStepSubtitle = useCallback(
  (step: WizardStepType): string | undefined => {
    if (!visitedSteps.has(step) || step === selectedStep) return undefined;
    if (step === 'members' && hasNoAssignedMembers) return t('wizard.stepError.noMember');
    if (stepFields[step].some((f) => !!errors[f])) return t('wizard.stepError.requiredFields');
    return undefined;
  },
  [visitedSteps, selectedStep, errors, hasNoAssignedMembers, t],
);
```

#### Krok 4 — Zmodyfikuj `handleStepChange`

```ts
const handleStepChange = useCallback(
  async (e: Ui5CustomEvent<WizardDomRef, WizardStepChangeEventDetail>) => {
    const targetStep = (e.detail.step.dataset.step ?? '') as WizardStepType;
    const currentIndex = wizardStepOrder.indexOf(selectedStep);
    const targetIndex = wizardStepOrder.indexOf(targetStep);

    // Oznacz bieżący krok jako odwiedzony
    setVisitedSteps((prev) => new Set([...prev, selectedStep]));

    if (targetIndex > currentIndex) {
      // Nawigacja w przód: uruchom walidację pól bieżącego kroku
      // ale nie blokuj przejścia (soft validation — tylko aktualizacja ikon)
      const fields = stepFields[selectedStep];
      if (fields.length > 0) {
        await trigger(fields);
      }
    }

    setSelectedStep(targetStep);
  },
  [selectedStep, trigger],
);
```

#### Krok 5 — Zmodyfikuj `onNextClick` (krok `metadata` bez zmian, reszta kroków aktualizuje ikony)

```ts
const onNextClick = useCallback(async () => {
  if (selectedStep !== 'metadata' && selectedStep !== 'success' && hasNoAssignedMembers) return;

  setVisitedSteps((prev) => new Set([...prev, selectedStep]));

  switch (selectedStep) {
    case 'metadata':
      // handleSubmit waliduje i blokuje jeśli błędy
      handleSubmit(() => setSelectedStep('members'))();
      break;
    case 'members': {
      const valid = await trigger(stepFields.members);
      if (!valid || hasNoAssignedMembers) return;
      setSelectedStep('componentSelection');
      break;
    }
    case 'componentSelection':
      setSelectedStep('supportInfo');
      break;
    case 'supportInfo': {
      const fields = stepFields.supportInfo;
      if (fields.length > 0) await trigger(fields);
      setSelectedStep('summarize');
      break;
    }
    case 'summarize':
      if (isSubmitting) return;
      void handleCreateManagedControlPlane();
      break;
    case 'success':
      resetFormAndClose();
      break;
    default:
      break;
  }
}, [selectedStep, hasNoAssignedMembers, handleSubmit, trigger, isSubmitting, handleCreateManagedControlPlane, resetFormAndClose]);
```

#### Krok 6 — Zaktualizuj `isStepDisabled`

```ts
const isStepDisabled = useCallback(
  (step: WizardStepType) => {
    // Tylko step success jest zablokowany — do momentu zapisu
    return step === 'success' && selectedStep !== 'success';
  },
  [selectedStep],
);
```

#### Krok 7 — Zaktualizuj `WizardStep` JSX

```tsx
<WizardStep
  icon={getStepIcon('metadata', 'create-form')}
  subtitleText={getStepSubtitle('metadata')}
  titleText={t('common.metadata')}
  disabled={isStepDisabled('metadata')}
  selected={selectedStep === 'metadata'}
  data-step="metadata"
>
  ...
</WizardStep>

<WizardStep
  icon={getStepIcon('members', 'user-edit')}
  subtitleText={getStepSubtitle('members')}
  titleText={t('common.members')}
  disabled={isStepDisabled('members')}
  selected={selectedStep === 'members'}
  data-step="members"
>
  ...
</WizardStep>

// analogicznie dla każdego kroku
```

#### Krok 8 — Zainicjalizuj `visitedSteps` przy edit mode

```ts
const [visitedSteps, setVisitedSteps] = useState<Set<WizardStepType>>(() =>
  new Set(
    isEditMode
      ? (wizardStepOrder.filter((s) => s !== 'success') as WizardStepType[])
      : (['metadata'] as WizardStepType[]),
  ),
);

// Reset przy zamknięciu
useEffect(() => {
  if (!isOpen) {
    setVisitedSteps(new Set(isEditMode ? wizardStepOrder.filter((s) => s !== 'success') : ['metadata']));
  }
}, [isOpen, isEditMode]);
```

### Zmiany analogiczne — V1 (`CreateManagedControlPlaneWizardContainer.tsx`)

Identyczna logika, z różnicą:
- brak `supportInfo` kroku (nie istnieje w V1)
- `stepFields.componentSelection` = `['componentsList']` (V1 używa RHF dla komponentów)
- Walidacja `componentSelection`: sprawdź `hasMissingComponentVersions` zamiast `trigger`

```ts
const stepFields: Record<WizardStepType, (keyof CreateDialogProps)[]> = {
  metadata: ['name', 'displayName', 'chargingTarget', 'chargingTargetType'],
  members: ['members'],
  componentSelection: ['componentsList'],
  summarize: [],
  success: [],
};
```

Dla `componentSelection` w `onNextClick`:
```ts
case 'componentSelection': {
  const valid = await trigger(['componentsList']);
  if (!valid || hasMissingComponentVersions) return;
  setSelectedStep('summarize');
  break;
}
```

### Klucze i18n do dodania

```json
{
  "wizard": {
    "stepError": {
      "requiredFields": "Uzupełnij wymagane pola",
      "noMember": "Brak przypisanego członka",
      "missingVersion": "Brak wersji komponentu"
    }
  }
}
```

### Opcjonalne ulepszenie — CSS error na kółku kroku

UI5 nie daje bezpośredniego dostępu do kolorowania kółka etapu. Jeśli zmiana `icon` nie jest wystarczająco widoczna, można dodać CSS:

```css
/* WizardStepError.module.css */
:global(ui5-wizard-step[data-step-state="error"]) {
  /* SAP token dla koloru błędu */
  --ui5-step-wizard-active-bg: var(--sapNegativeColor);
}
```

I ustawić `data-step-state` atrybut na `WizardStep`:
```tsx
<WizardStep
  data-step-state={visitedSteps.has('metadata') && stepHasError('metadata') ? 'error' : undefined}
  ...
/>
```

### Priorytety implementacji

| Priorytet | Co | Gdzie |
|---|---|---|
| P0 | `trigger` + `stepFields` + `visitedSteps` + `getStepIcon` | V2 |
| P0 | `isStepDisabled` — odblokuj kroki | V2 |
| P0 | `handleStepChange` — soft validation przy click | V2 |
| P1 | Analogiczne zmiany | V1 |
| P1 | Klucze i18n | `src/utils/i18n/` |
| P2 | CSS error na kółku kroku | opcjonalne |

### Uwagi dotyczące testów

- Cypress testy w `CreateControlPlaneV2WizardContainer.cy.tsx` prawdopodobnie zakładają, że kroki są `disabled` — sprawdź asercje `invoke('prop', 'disabled')` i zaktualizuj je
- Nowa logika `visitedSteps` wymaga testowania: edit mode (wszystkie odwiedzone), create mode (tylko metadata), reset przy zamknięciu
- Walidacja na `handleStepChange` jest async — w testach użyj `cy.wait()` lub poczekaj na zmianę ikony

---

## Podsumowanie

Kluczowa zmiana mentalna: zamiast **blokować dostęp** do kroków, **informujemy użytkownika** o błędach poprzez ikony. Użytkownik może swobodnie poruszać się po formularzu, a każda próba wyjścia do przodu uaktualnia stan ikon. Wynik: mniejsza frustracja, lepsza orientacja w formularzu, bez utraty gwarancji, że błędy zostaną naprawione przed wysłaniem (walidacja przy `create`/`update`).
