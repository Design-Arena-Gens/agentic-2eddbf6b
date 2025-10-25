import { useEffect, useState } from "react";

type Initializer<T> = T | (() => T);

const isFunction = <T,>(value: Initializer<T>): value is () => T =>
  typeof value === "function";

export function usePersistentState<T>(
  key: string,
  initialValue: Initializer<T>,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") {
      return isFunction(initialValue) ? initialValue() : initialValue;
    }

    try {
      const stored = window.localStorage.getItem(key);
      if (stored) {
        return JSON.parse(stored) as T;
      }
    } catch {
      // ignore malformed JSON and fall back to default
    }

    return isFunction(initialValue) ? initialValue() : initialValue;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // ignore write errors (private mode, quota, etc.)
    }
  }, [key, state]);

  const update = (value: T | ((prev: T) => T)) => {
    setState((prev) => (typeof value === "function" ? (value as any)(prev) : value));
  };

  return [state, update];
}

