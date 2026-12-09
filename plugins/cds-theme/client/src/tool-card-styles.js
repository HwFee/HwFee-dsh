/**
 * Stylesheet for the theme's own tool cards (`tool-views.js`).
 *
 * VISUAL CONTRACT — three separate pieces, never one host-style box:
 *
 *   1. header row: 24px minimum, flex flow, chevron + in-flow spinner +
 *      summary text + at most one status capsule;
 *   2. request card: 8px radius, 8px/12px padding, one step off the code
 *      surface, a double inset hairline, two hover-revealed corner controls
 *      with a static 52px text reserve;
 *   3. response: transparent, borderless, unlabelled flowing text, offset
 *      5px/8px under the request card.
 *
 * Every surface and ink is a host token so both palettes follow the theme
 * without a second rule set in `styles.js`.
 */
export function toolCardRules() {
  return `
/* ---- owned tool cards: header, request, bare response ------------------ */
[data-cds-tool-owned] {
  display: flex;
  flex-direction: column;
  font-family: var(--dsw-font-family, sans-serif) !important;
  font-size: calc(13px + var(--dsh-content-font-delta, 0px));
  line-height: calc(19px + var(--dsh-content-font-delta, 0px));
  font-weight: 400;
  letter-spacing: normal;
  color: var(--dsw-alias-label-secondary);
}
[data-cds-tool-head] {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  color: var(--dsw-alias-label-tertiary);
  transition: color 100ms cubic-bezier(0.16, 1, 0.3, 1);
}
[data-cds-tool-head].is-expandable {
  cursor: pointer;
}
[data-cds-tool-head].is-expandable:hover,
[data-cds-tool-head].is-expandable:focus-visible {
  color: var(--dsw-alias-label-secondary);
}
[data-cds-tool-head]:focus-visible {
  outline: none;
}
[data-cds-tool-owned][data-state="error"] [data-cds-tool-head] {
  color: var(--dsw-alias-state-error-primary);
}
[data-cds-tool-owned][data-state="stopped"] [data-cds-tool-head] {
  color: var(--dsw-alias-state-warn-label, var(--dsw-alias-label-tertiary));
}
.dct-tool-chevron {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  transform: rotate(-90deg);
  transition: transform 160ms cubic-bezier(0.16, 1, 0.3, 1);
}
[data-cds-tool-owned][data-expanded="true"] .dct-tool-chevron {
  transform: none;
}
.dct-tool-spinner {
  flex: none;
  box-sizing: border-box;
  width: 12px;
  height: 12px;
  border: 1.5px solid color-mix(in srgb, currentColor 30%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: dct-tool-spin 0.7s linear infinite;
}
@keyframes dct-tool-spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .dct-tool-spinner { animation-duration: 1.6s; }
  .dct-tool-chevron { transition: none; }
}
.dct-tool-title {
  /* THE TOOL NAME ALWAYS SHOWS IN FULL. flex:none takes the title out of
     the shrink pool entirely: a long summary (a grep pattern plus its path,
     a workdir) ellipsises ITSELF instead of squeezing the title down to a
     single letter. The ellipsis below is only the safety valve for a title
     longer than the whole row, never the normal path. */
  flex: none;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.dct-tool-summary {
  /* Yield before the title does — unconditionally. flex: 1 1 0 gives the
     summary a zero basis and lets it absorb (and truncate) whatever space
     the title, spinner and capsule leave behind, so a long workdir or
     pattern never competes with the tool name for the same row. */
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-weight: 400;
}
.dct-tool-status {
  flex: none;
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  corner-shape: round;
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 10%, transparent);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dct-tool-status[data-tone="success"] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.dct-tool-status[data-tone="warn"] {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-label, #b45309) 12%, transparent);
  color: var(--dsw-alias-state-warn-label, #b45309);
}
.dct-tool-status[data-tone="error"] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.dct-tool-body {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 4px 10px 8px 10px;
}
.dct-tool-body-actions {
  top: 10px;
  right: 16px;
}
.dct-tool-body:hover > .dct-tool-body-actions .dct-tool-action,
.dct-tool-body:focus-within > .dct-tool-body-actions .dct-tool-action {
  opacity: 1;
  pointer-events: auto;
}
.dct-tool-request {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 12px;
  border: 0;
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-markdown-code-block, var(--dsw-alias-bg-base)) 96%, var(--dsw-alias-label-primary, #1f1f1f));
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-markdown-code-block-small, 12px/1.6 var(--ds-font-family-code));
  font-family: var(--ds-font-family-code) !important;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: none;
  overflow: visible;
}
.dct-tool-request::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  box-shadow:
    inset 0 0 0 1px var(--dsw-alias-border-l1),
    inset 0 0 0 1px var(--cds-card-surface, var(--dsw-alias-bg-base));
}
.dct-tool-request[data-inspect] > *:not(.dct-tool-actions),
.dct-tool-request[data-copy] > *:not(.dct-tool-actions) {
  padding-right: 52px;
}
.dct-tool-actions {
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-flex;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  pointer-events: none;
}
.dct-tool-action {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--cds-copy-size, 18px);
  height: var(--cds-copy-size, 18px);
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--cds-copy-radius, 4px);
  background: transparent;
  color: var(--cds-copy-ink, var(--dsw-alias-label-tertiary));
  font: inherit;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--cds-copy-reveal, 100ms) cubic-bezier(0.16, 1, 0.3, 1),
    color var(--cds-copy-reveal, 100ms) cubic-bezier(0.16, 1, 0.3, 1);
}
.dct-tool-request:hover .dct-tool-action,
.dct-tool-request:focus-within .dct-tool-action {
  opacity: 1;
  pointer-events: auto;
}
.dct-tool-action:hover {
  color: var(--cds-copy-ink-hover, var(--dsw-alias-label-primary));
}
.dct-tool-action:focus-visible {
  outline: 1px solid var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
  outline-offset: 1px;
}
.dct-tool-copy[data-copied="true"] {
  color: var(--dsw-alias-state-success-primary);
}
@media (hover: none) {
  .dct-tool-action { opacity: 1; pointer-events: auto; }
}
@media (prefers-reduced-motion: reduce) {
  .dct-tool-action { transition: none; }
}
.dct-tool-respond {
  margin: 5px 0 0;
  padding: 5px 8px;
  background: transparent;
  border: 0;
  outline: 0;
  color: var(--dsw-alias-label-secondary);
  font: var(--dsw-font-markdown-code-block-small, 12px/1.6 var(--ds-font-family-code));
  font-family: var(--ds-font-family-code) !important;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: none;
  overflow: visible;
}
.dct-tool-output-toggle {
  margin: 2px 0 0;
  padding: 0 8px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
}
.dct-tool-output-toggle:hover,
.dct-tool-output-toggle:focus-visible {
  color: var(--dsw-alias-label-primary);
  outline: none;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.dct-tool-note {
  margin: 2px 0 0;
  padding: 0 8px;
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-family, sans-serif) !important;
  font-size: calc(12px + var(--dsh-content-font-delta, 0px));
  line-height: 18px;
  white-space: normal;
  overflow-wrap: anywhere;
}
/* The request card's inner building blocks. */
.dct-command-block {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.dct-tool-workdir {
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-family, sans-serif);
  font-size: 11px;
  line-height: 16px;
  overflow-wrap: anywhere;
}
.dct-command-line {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}
.dct-prompt {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
  user-select: none;
}
.dct-command {
  min-width: 0;
  font: inherit;
  white-space: inherit;
  overflow-wrap: inherit;
}
.dct-command [data-token="command"],
.dct-command [data-token="flag"] {
  color: var(--dsw-alias-state-business-primary, #0073e6);
}
.dct-command [data-token="arg"] {
  color: var(--dsw-alias-state-success-primary, #1e9e3c);
}
.dct-command [data-token="operator"] {
  color: var(--dsw-alias-label-tertiary);
}
.dct-command [data-token="string"] {
  color: var(--dsw-alias-state-success-primary, #1e9e3c);
}
.dct-field {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.dct-field-block {
  flex-direction: column;
  gap: 2px;
}
.dct-field-label {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-family, sans-serif);
  font-size: 11px;
  line-height: 16px;
  text-transform: lowercase;
}
.dct-field-value {
  min-width: 0;
  overflow-wrap: anywhere;
}
.dct-field-text {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary);
}
.dct-fields {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dct-request-label {
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-family, sans-serif);
  font-size: 11px;
  line-height: 16px;
}
.dct-search-request,
.dct-web-request,
.dct-message-request {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.dct-search-pattern,
.dct-web-query,
.dct-web-url {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.dct-search-pattern code,
.dct-web-query code,
.dct-web-url code {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
  font: inherit;
}
.dct-message-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.dct-message-target {
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
}
.dct-message-body {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family, sans-serif) !important;
  font-size: calc(13px + var(--dsh-content-font-delta, 0px));
  line-height: calc(19px + var(--dsh-content-font-delta, 0px));
}
.dct-path {
  color: var(--dsw-alias-label-primary);
  font: inherit;
}
.dct-path-button {
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  text-align: left;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}
.dct-path-button:hover {
  color: var(--dsw-alias-label-secondary);
}
/* Search output: grouped hits on the bare surface. */
.dct-search-output,
.dct-web-output {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dct-search-file {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.dct-search-lines {
  display: flex;
  flex-direction: column;
}
.dct-search-line {
  display: flex;
  gap: 8px;
  min-width: 0;
}
.dct-search-number {
  flex: none;
  min-width: 3ch;
  text-align: right;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-variant-numeric: tabular-nums;
  user-select: none;
}
.dct-search-text {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: inherit;
  color: var(--dsw-alias-label-secondary);
}
.dct-search-empty,
.dct-web-empty {
  color: var(--dsw-alias-label-tertiary);
}
.dct-search-recovery {
  margin-top: 2px;
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-family, sans-serif);
  font-size: 11px;
  line-height: 16px;
}
.dct-web-answer {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family, sans-serif) !important;
  font-size: calc(13px + var(--dsh-content-font-delta, 0px));
  line-height: calc(19px + var(--dsh-content-font-delta, 0px));
}
.dct-web-source {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.dct-web-source-title {
  color: var(--dsw-alias-brand-primary, #0f62fe);
  text-decoration: none;
  overflow-wrap: anywhere;
}
.dct-web-source-title:hover {
  text-decoration: underline;
}
.dct-web-snippet {
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-family, sans-serif);
  font-size: 12px;
  line-height: 17px;
}
/* Todo: a small plan checklist. */
.dct-todo-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dct-todo-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.dct-todo-check {
  flex: none;
  width: 12px;
  color: var(--dsw-alias-label-tertiary);
}
.dct-todo-item[data-status="completed"] .dct-todo-check {
  color: var(--dsw-alias-state-success-primary);
}
.dct-todo-item[data-status="in_progress"] .dct-todo-check {
  color: var(--dsw-alias-state-business-primary, #0073e6);
}
.dct-todo-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary);
  font-family: var(--dsw-font-family, sans-serif) !important;
  font-size: calc(13px + var(--dsh-content-font-delta, 0px));
  line-height: calc(19px + var(--dsh-content-font-delta, 0px));
}
`
}
