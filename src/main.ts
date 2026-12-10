import './components/lab-component-a.ts';
import './components/lab-component-b.ts';
import './components/lab-diagnostics.ts';
import {
  inspectAmbientEnvironment,
  peekEnvironment,
} from './core/environment-resolver.ts';
import { createLabIdentity } from './core/identity.ts';
import { createLogicalRoot } from './core/logical-root.ts';
import type { LabComponentA } from './components/lab-component-a.ts';
import type { LabComponentB } from './components/lab-component-b.ts';

const headerSlotEl = document.querySelector('#header-slot');
const footerSlotEl = document.querySelector('#footer-slot');
const stagingSlotEl = document.querySelector('#staging-slot');

if (!headerSlotEl || !footerSlotEl || !stagingSlotEl) {
  throw new Error('Demo slots missing from index.html');
}

const headerSlot: Element = headerSlotEl;
const footerSlot: Element = footerSlotEl;
const stagingSlot: Element = stagingSlotEl;

const bareMode = new URLSearchParams(location.search).has('bare');

function createA(instanceId?: string): LabComponentA {
  const el = document.createElement('lab-component-a');
  if (instanceId) {
    el.setAttribute('instance-id', instanceId);
  }
  return el;
}

function createB(instanceId?: string): LabComponentB {
  const el = document.createElement('lab-component-b');
  if (instanceId) {
    el.setAttribute('instance-id', instanceId);
  }
  return el;
}

function ensureDefaults(): void {
  if (!headerSlot.querySelector('lab-component-a')) {
    headerSlot.append(createA('demo-a'));
  }
  if (!footerSlot.querySelector('lab-component-b')) {
    footerSlot.append(createB('demo-b'));
  }
}

if (!bareMode) {
  ensureDefaults();
}

document.querySelector('#add-a')?.addEventListener('click', () => {
  headerSlot.append(createA());
});

document.querySelector('#add-b')?.addEventListener('click', () => {
  footerSlot.append(createB());
});

document.querySelector('#remove-a')?.addEventListener('click', () => {
  headerSlot.querySelector('lab-component-a')?.remove();
});

document.querySelector('#remove-b')?.addEventListener('click', () => {
  footerSlot.querySelector('lab-component-b')?.remove();
});

document.querySelector('#reconnect-a')?.addEventListener('click', () => {
  const el =
    headerSlot.querySelector('lab-component-a') ??
    stagingSlot.querySelector('lab-component-a');
  if (!el) {
    return;
  }
  el.remove();
  headerSlot.append(el);
});

document.querySelector('#move-a-to-footer')?.addEventListener('click', () => {
  const el = headerSlot.querySelector('lab-component-a');
  if (!el) {
    return;
  }
  footerSlot.append(el);
});

document.querySelector('#move-a-to-header')?.addEventListener('click', () => {
  const el =
    footerSlot.querySelector('lab-component-a') ??
    stagingSlot.querySelector('lab-component-a');
  if (!el) {
    return;
  }
  headerSlot.append(el);
});

document.querySelector('#reset-defaults')?.addEventListener('click', () => {
  headerSlot.replaceChildren();
  footerSlot.replaceChildren();
  stagingSlot.replaceChildren();
  ensureDefaults();
});

Object.defineProperty(window, '__clmLab', {
  value: {
    peekEnvironment: () => peekEnvironment(document),
    inspectAmbient: () => inspectAmbientEnvironment(document),
    createLogicalRoot,
    createLabIdentity,
  },
  configurable: true,
});
