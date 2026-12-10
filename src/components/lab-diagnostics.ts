import { LitElement, css, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { peekEnvironment } from '../core/environment-resolver.ts';
import type { LogicalEnvironmentSnapshot } from '../core/types.ts';

/**
 * Display-only panel. Uses peekEnvironment so it never creates a logical root.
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
    const env = peekEnvironment(this.ownerDocument);
    this.snapshot = env ? env.snapshot() : null;
  }

  override render() {
    if (!this.snapshot) {
      return html`<pre data-testid="diagnostics">No ambient logical environment yet.</pre>`;
    }

    const lines = [
      `environmentId: ${this.snapshot.environmentId}`,
      `members (${this.snapshot.members.length}):`,
      ...this.snapshot.members.map(
        (member) => `  - ${member.tagName} :: ${member.instanceId}`,
      ),
    ];

    return html`<pre data-testid="diagnostics">${lines.join('\n')}</pre>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'lab-diagnostics': LabDiagnostics;
  }
}
