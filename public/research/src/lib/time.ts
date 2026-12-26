import { useEffect, useState } from "react";

let time = 0;
const listeners = new Set<(value: number) => void>();

export function readTime(): number {
  return time;
}

export function writeTime(next: number): void {
  if (!Number.isFinite(next) || next === time) return;
  time = next;
  for (const listener of listeners) listener(time);
}

export function followTime(listener: (value: number) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTime(): [number, (next: number) => void] {
  const [value, setValue] = useState(readTime);
  useEffect(() => followTime(setValue), []);
  return [value, writeTime];
}
