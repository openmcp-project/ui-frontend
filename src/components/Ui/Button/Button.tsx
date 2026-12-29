/*
 * SPDX-FileCopyrightText: 2025 SAP SE or an SAP affiliate company and ui-frontend contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  type CSSProperties,
  type FocusEvent,
  forwardRef,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useId,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { type IconData, getIconDataSync } from '@ui5/webcomponents-base/dist/asset-registries/Icons.js';
import cx from 'clsx';

import styles from './Button.module.css';

export type ButtonDesign = 'Default' | 'Positive' | 'Negative' | 'Transparent' | 'Emphasized' | 'Attention';
export type ButtonType = 'Button' | 'Submit' | 'Reset';

interface ButtonAccessibilityAttributes {
  expanded?: 'true' | 'false';
  hasPopup?: 'dialog' | 'grid' | 'listbox' | 'menu' | 'tree';
  ariaLabel?: string;
  ariaKeyShortcuts?: string;
  controls?: string;
}

export interface ButtonProps {
  children?: ReactNode;
  /** Visual style of the button. @default "Default" */
  design?: ButtonDesign;
  disabled?: boolean;
  /** SAP icon name, e.g. "add" or the imported module default "SAP-icons-v5/add" */
  icon?: string;
  /** Same as icon but rendered after the text */
  endIcon?: string;
  /** Custom tooltip shown on hover and focus (replaces the native title tooltip) */
  tooltip?: string;
  /** Alias for tooltip — some call sites pass title directly */
  title?: string;
  /** By default the tooltip is shown only on icon-only buttons. Set this to also show it when the button has visible text. */
  showTooltipWithText?: boolean;
  /** Maps to the native button type attribute. @default "Button" */
  type?: ButtonType;
  /** Shows a loading indicator and disables interaction */
  loading?: boolean;
  /** Delay in ms before the spinner appears. @default 0 */
  loadingDelay?: number;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  onMouseEnter?: (event: MouseEvent<HTMLButtonElement>) => void;
  onMouseLeave?: (event: MouseEvent<HTMLButtonElement>) => void;
  onFocus?: (event: FocusEvent<HTMLButtonElement>) => void;
  onBlur?: (event: FocusEvent<HTMLButtonElement>) => void;
  accessibilityAttributes?: ButtonAccessibilityAttributes;
  accessibleName?: string;
  accessibleNameRef?: string;
  accessibleDescription?: string;
  className?: string;
  style?: CSSProperties;
  id?: string;
  form?: string;
  tabIndex?: number;
  rel?: string;
  'data-testid'?: string;
  'data-cy'?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-expanded'?: boolean | 'true' | 'false';
  'aria-haspopup'?: boolean | 'dialog' | 'grid' | 'listbox' | 'menu' | 'tree' | 'false' | 'true';
  'aria-controls'?: string;
  'aria-pressed'?: boolean | 'true' | 'false' | 'mixed';
  /** @deprecated Set type="Submit" instead */
  submits?: boolean;
  [key: `data-${string}`]: string | undefined;
}

function SapIcon({ name, className }: { name: string; className?: string }) {
  const data = getIconDataSync(name);
  if (!data || !('pathData' in data) || !(data as IconData).pathData) return null;
  const iconData = data as IconData;
  const paths = Array.isArray(iconData.pathData) ? iconData.pathData : [iconData.pathData as string];
  const viewBox = iconData.viewBox ?? '0 0 16 16';
  return (
    <svg aria-hidden="true" className={className} viewBox={viewBox}>
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    children,
    design = 'Default',
    disabled,
    icon,
    endIcon,
    tooltip,
    showTooltipWithText = false,
    type = 'Button',
    loading = false,
    loadingDelay = 0,
    onClick,
    onMouseEnter,
    onMouseLeave,
    onFocus,
    onBlur,
    accessibilityAttributes,
    accessibleName,
    accessibleNameRef,
    accessibleDescription,
    className,
    style,
    id,
    form,
    tabIndex,
    rel,
    title,
    submits,
    'data-testid': dataTestId,
    'data-cy': dataCy,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-expanded': ariaExpanded,
    'aria-haspopup': ariaHasPopup,
    'aria-controls': ariaControls,
    'aria-pressed': ariaPressed,
    ...restDataProps
  },
  ref,
) {
  const hasText = children != null && children !== false && children !== '';
  const iconOnly = !!icon && !hasText && !endIcon;

  const nativeType = submits && type === 'Button' ? 'submit' : (type.toLowerCase() as 'button' | 'submit' | 'reset');

  const resolvedAriaLabel = ariaLabel ?? accessibilityAttributes?.ariaLabel ?? accessibleName;
  const resolvedAriaLabelledBy = ariaLabelledBy ?? accessibleNameRef;
  const resolvedAriaExpanded = ariaExpanded ?? accessibilityAttributes?.expanded;
  const resolvedAriaHasPopup = ariaHasPopup ?? accessibilityAttributes?.hasPopup;
  const resolvedAriaControls = ariaControls ?? accessibilityAttributes?.controls;
  const resolvedAriaKeyShortcuts = accessibilityAttributes?.ariaKeyShortcuts;

  // ── Tooltip ────────────────────────────────────────────────────────────────
  const tooltipText = tooltip ?? title;
  // Show tooltip visually only on icon-only buttons; opt-in for buttons with text.
  const tooltipActive = !!tooltipText && (iconOnly || showTooltipWithText);
  const tooltipId = useId();
  const descriptionId = useId();
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties>({});

  const positionAndShow = useCallback((target: HTMLButtonElement) => {
    const rect = target.getBoundingClientRect();
    const gap = 6;
    const above = rect.top > 50;
    setTooltipStyle(
      above
        ? { left: rect.left + rect.width / 2, top: rect.top - gap, transform: 'translateX(-50%) translateY(-100%)' }
        : { left: rect.left + rect.width / 2, top: rect.bottom + gap, transform: 'translateX(-50%)' },
    );
    setTooltipVisible(true);
  }, []);

  const handleMouseEnter = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      if (tooltipActive) positionAndShow(e.currentTarget);
      onMouseEnter?.(e);
    },
    [tooltipActive, positionAndShow, onMouseEnter],
  );

  const handleMouseLeave = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      setTooltipVisible(false);
      onMouseLeave?.(e);
    },
    [onMouseLeave],
  );

  const handleFocus = useCallback(
    (e: FocusEvent<HTMLButtonElement>) => {
      if (tooltipActive) positionAndShow(e.currentTarget);
      onFocus?.(e);
    },
    [tooltipActive, positionAndShow, onFocus],
  );

  const handleBlur = useCallback(
    (e: FocusEvent<HTMLButtonElement>) => {
      setTooltipVisible(false);
      onBlur?.(e);
    },
    [onBlur],
  );

  const resolvedAriaDescribedBy =
    [tooltipText ? tooltipId : null, accessibleDescription ? descriptionId : ariaDescribedBy]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <>
      <button
        ref={ref}
        aria-controls={resolvedAriaControls}
        aria-describedby={resolvedAriaDescribedBy}
        aria-expanded={resolvedAriaExpanded}
        aria-haspopup={resolvedAriaHasPopup}
        aria-keyshortcuts={resolvedAriaKeyShortcuts}
        aria-label={resolvedAriaLabel}
        aria-labelledby={resolvedAriaLabelledBy}
        aria-pressed={ariaPressed}
        className={cx(
          styles.button,
          design === 'Emphasized' && styles.emphasized,
          design === 'Positive' && styles.positive,
          design === 'Negative' && styles.negative,
          design === 'Attention' && styles.attention,
          design === 'Transparent' && styles.transparent,
          iconOnly && styles.iconOnly,
          loading && styles.loading,
          className,
        )}
        data-cy={dataCy}
        data-design={design}
        data-icon={icon || undefined}
        data-testid={dataTestId}
        data-tooltip={tooltipText || undefined}
        disabled={disabled}
        form={form}
        id={id}
        rel={rel}
        style={style}
        tabIndex={tabIndex}
        type={nativeType}
        onBlur={handleBlur}
        onClick={loading ? undefined : onClick}
        onFocus={handleFocus}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        {...restDataProps}
      >
        {loading ? (
          <>
            <span className={styles.loadingContent}>
              {icon && <SapIcon className={cx(styles.icon, hasText && styles.iconWithText)} name={icon} />}
              {children}
              {endIcon && <SapIcon className={styles.endIcon} name={endIcon} />}
            </span>
            <span
              aria-hidden="true"
              className={styles.spinner}
              style={loadingDelay ? ({ '--_spinner-delay': `${loadingDelay}ms` } as CSSProperties) : undefined}
            >
              <span className={styles.spinnerDot} />
              <span className={styles.spinnerDot} />
              <span className={styles.spinnerDot} />
            </span>
          </>
        ) : (
          <>
            {icon && <SapIcon className={cx(styles.icon, hasText && styles.iconWithText)} name={icon} />}
            {children}
            {endIcon && <SapIcon className={styles.endIcon} name={endIcon} />}
          </>
        )}
      </button>
      {accessibleDescription && (
        <span className={styles.srOnly} id={descriptionId}>
          {accessibleDescription}
        </span>
      )}
      {tooltipText &&
        createPortal(
          <div
            id={tooltipId}
            className={cx(styles.tooltip, tooltipVisible && styles.tooltipVisible)}
            role="tooltip"
            style={tooltipStyle}
          >
            {tooltipText}
          </div>,
          document.body,
        )}
    </>
  );
});
