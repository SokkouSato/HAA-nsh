// A tiny local state helper: one signal pair per call site, so screens can hold
// transient UI state (which confirmation is open, which row is selected)
// without adding a store field for each one.
import { signal } from "nsh";

export interface UiState<T> {
  /** Reads the value; call it inside the component body to track it. */
  (): T;
  /** Replaces the value. */
  set: (next: T) => void;
  /** Applies a function to the current value. */
  update: (fn: (prev: T) => T) => void;
}

export function useState<T>(initial: T): UiState<T> {
  const cell = signal<T>(initial);
  const read = (() => cell()) as UiState<T>;
  read.set = (next: T) => cell.set(next);
  read.update = (fn: (prev: T) => T) => cell.set(fn(cell()));
  return read;
}
