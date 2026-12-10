import { LitElement, css, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { inspectAmbientEnvironment } from '../core/environment-resolver.ts';
import type {
  AmbientDiscoveryState,
  LogicalEnvironmentSnapshot,
} from '../core/types.ts';

/**
 * Display-only panel. Uses inspectAmbientEnvironment so it never creates or mutates a root.
 */
@customElement('lab-diagnostics')
export class LabDiagnostics extends LitElement {
  static styles = css`
    :host {
      display: block;
      font: 0.875rem/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      color: #1a1a1a;
    }

    pre {
      margin: 0;
      padding: 0.75rem;
      background: #f4f4f4;
      border: 1px solid #ccc;
      overflow: auto;
      white-space: pre-wrap;
    }
  `;

  @state()
  private ambient: AmbientDiscoveryState = { state: 'absent' };

  @state()
  private snapshot: LogicalEnvironmentSnapshot | null = null;

  #timer = 0;

  override connectedCallback(): void {
    super.connectedCallback();
    this.refresh();
    this.#timer = window.setInterval(() => this.refresh(), 250);
  }

  override disconnectedCallback(): void {
    window.clearInterval(this.#timer);
    super.disconnectedCallback();
  }

  refresh(): void {
    const ambient = inspectAmbientEnvironment(this.ownerDocument);
    this.ambient = ambient;
    this.snapshot =
      ambient.state === 'compatible' ? ambient.environment.snapshot() : null;
  }

  override render() {
    if (this.ambient.state === 'absent') {
      return html`<pre data-testid="diagnostics" data-ambient-state="absent">No ambient logical environment yet.</pre>`;
    }

    if (this.ambient.state === 'incompatible') {
      return html`<pre
        data-testid="diagnostics"
        data-ambient-state="incompatible"
      >Incompatible ambient environment present (unchanged).
reason: ${this.ambient.reason}</pre>`;
    }

    const snap = this.snapshot!;
    const lines = [
      `ambientState: compatible`,
      `environmentId: ${snap.environmentId}`,
      `protocolId: ${snap.protocolId}`,
      `protocolVersion: ${snap.protocolVersion}`,
      `members (${snap.members.length}):`,
      ...snap.members.map(
        (member) => `  - ${member.tagName} :: ${member.instanceId}`,
      ),
    ];

    return html`<pre data-testid="diagnostics" data-ambient-state="compatible">${lines.join('\n')}</pre>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'lab-diagnostics': LabDiagnostics;
  }
}
