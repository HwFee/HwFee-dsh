/**
 * Stylesheet for the theme's own tool cards (`tool-views.js`).
 *
 * VISUAL CONTRACT — three separate pieces, never one host-style box:
 *
 *   1. header row: 24px minimum, flex flow, an in-flow spinner in the
 *      chevron's seat while running (the chevron once settled), summary
 *      text, an optional slim progress meter, at most one status capsule;
 *   2. request card: var(--dsw-radius-lg) radius, 8px/12px padding,
 *      --cds-card-surface background, a .5px solid
 *      var(--dsw-alias-border-l2) border, two hover-revealed corner controls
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
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
}
.dct-tool-spinner svg {
  display: block;
  width: 14px;
  height: 14px;
  animation: dct-tool-spin 1s linear infinite;
}
@keyframes dct-tool-spin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .dct-tool-spinner svg { animation-duration: 1.6s; }
  .dct-tool-chevron { transition: none; }
  .dct-tool-progress-fill { transition: none; }
}
.dct-tool-title {
  /* THE TOOL NAME ALWAYS SHOWS IN FULL against long summaries, while a very
     long Bash title without a summary still truncates inside the row instead
     of overflowing past the trailing status pill. */
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.dct-tool-summary {
  /* Yield before the title does, and do not push status capsules to the far
     right edge so every card shares the same compact header rhythm. */
  flex: 0 10000 auto;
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
.dct-tool-progress {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.dct-tool-progress-track {
  display: block;
  width: 56px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 22%, transparent);
  overflow: hidden;
}
.dct-tool-progress-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--dsw-alias-state-success-primary);
  transition: width 240ms cubic-bezier(0.16, 1, 0.3, 1);
}
.dct-tool-progress-label {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
}
.dct-tool-body {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 4px 10px 8px 10px;
}
.dct-tool-request {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 12px;
  border: .5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--cds-card-surface, var(--dsw-alias-markdown-code-block, var(--dsw-alias-bg-base)));
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-markdown-code-block-small, 12px/1.6 var(--ds-font-family-code));
  font-family: var(--ds-font-family-code) !important;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: none;
  overflow: visible;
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
.dct-tool-actions.dct-tool-body-actions {
  top: 10px;
  right: 16px;
}
.dct-tool-body:hover > .dct-tool-body-actions .dct-tool-action,
.dct-tool-body:focus-within > .dct-tool-body-actions .dct-tool-action {
  opacity: 1;
  pointer-events: auto;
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
  text-transform: uppercase;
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
  text-transform: uppercase;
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
/* Todo: a small plan checklist. The marker is a CSS-drawn 14px circle --
   hollow ring when pending, a ring with a centre dot while in progress, a
   filled disc with a tick when completed -- so all three share one geometry
   instead of three unrelated text glyphs at three baselines. The glyph
   text stays in the DOM (aria-hidden) only to carry the completed tick. */
.dct-todo-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dct-todo-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.dct-todo-check {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  margin-top: 3px;
  border-radius: 50%;
  border: 1.5px solid color-mix(in srgb, var(--dsw-alias-label-tertiary) 55%, transparent);
  background: transparent;
  color: transparent;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}
.dct-todo-item[data-status="completed"] .dct-todo-check {
  border-color: transparent;
  background: var(--dsw-alias-state-success-primary);
  color: var(--dsw-alias-bg-base);
}
.dct-todo-item[data-status="in_progress"] .dct-todo-check {
  border-color: var(--dsw-alias-state-business-primary, #0073e6);
  background: radial-gradient(circle, var(--dsw-alias-state-business-primary, #0073e6) 0, var(--dsw-alias-state-business-primary, #0073e6) 2px, transparent 2.5px);
  animation: dct-todo-pulse 1.6s var(--cds-ease-pulse, cubic-bezier(0.4, 0, 0.2, 1)) infinite;
}
@keyframes dct-todo-pulse {
  50% { opacity: .45; }
}
.dct-todo-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary);
  font-family: var(--dsw-font-family, sans-serif) !important;
  font-size: calc(13px + var(--dsh-content-font-delta, 0px));
  line-height: calc(19px + var(--dsh-content-font-delta, 0px));
}
.dct-todo-item[data-status="completed"] .dct-todo-text {
  color: var(--dsw-alias-label-tertiary);
  text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 55%, transparent);
}
.dct-todo-item[data-status="in_progress"] .dct-todo-text {
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
}
@media (prefers-reduced-motion: reduce) {
  .dct-todo-item[data-status="in_progress"] .dct-todo-check { animation: none; }
}
`
}
