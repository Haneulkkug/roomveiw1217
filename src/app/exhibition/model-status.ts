import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
let progress = -1;
let revision = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify() { listeners.forEach((listener) => listener()); }

export function updateModelProgress(value: number) {
  if (value === progress) return;
  progress = value;
  queueMicrotask(notify);
}

export function markModelChange() { revision++; notify(); }
export function useModelProgress() { return useSyncExternalStore(subscribe, () => progress, () => -1); }
export function useModelRevision() { return useSyncExternalStore(subscribe, () => revision, () => 0); }
export function modelRevision() { return revision; }
