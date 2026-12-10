import { useEffect, useState } from 'react';

/**
 * Like `useState` for strings, but remembered after the app closes. `name` must be unique per use.
 */
export function useStoredState<T extends string>(name: string, initial: T) {
  const [value, setValue] = useState<T>(() => (localStorage.getItem(name) as T | null) ?? initial);
  useEffect(() => localStorage.setItem(name, value), [name, value]);
  return [value, setValue] as const;
}
