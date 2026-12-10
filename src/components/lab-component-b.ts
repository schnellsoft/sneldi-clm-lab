import { LitElement, css, html } from 'lit';
import { customElement } from 'lit/decorators.js';
import {
  ConnectedInjectionError,
  LogicalEnvironmentController,
} from '../controllers/logical-environment-controller.ts';
import type { LogicalRoot } from '../core/types.ts';

@customElement('lab-component-b')
export class LabComponentB extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
      padding: 0.5rem 0.75rem;
      border: 1px solid #6a4a2a;
      background: #fbf2e8;
      color: #321;
      font: 0.875rem/1.4 system-ui, sans-serif;
    }

    .meta {
      margin: 0;
      opacity: 0.85;
      font-size: 0.75rem;
    }
  `;

  #logic: LogicalEnvironmentController;

  constructor() {
    super();
    this.#logic = new LogicalEnvironmentController(this);
  }

  get logicalEnvironment(): LogicalRoot | undefined {
    return this.#logic.environment;
  }

  get logicalInstanceId(): string {
    return this.#logic.instanceId;
  }

  get registrationStatus(): string {
    return this.#logic.registrationStatus;
  }

  get hasActiveRegistration(): boolean {
    return this.#logic.hasActiveRegistration;
  }

  /**
   * Explicit injection API for tests/demo.
   * Must be set while disconnected; connected-state changes are rejected.
   */
  injectEnvironment(environment: LogicalRoot | undefined): void {
    this.#logic.setEnvironment(environment);
  }

  override render() {
    return html`
      <strong>lab-component-b</strong>
      <p class="meta">id: ${this.#logic.instanceId}</p>
      <p class="meta">env: ${this.#logic.environment?.id ?? '—'}</p>
      <p class="meta">status: ${this.#logic.registrationStatus}</p>
    `;
  }
}

export { ConnectedInjectionError };

declare global {
  interface HTMLElementTagNameMap {
    'lab-component-b': LabComponentB;
  }
}
