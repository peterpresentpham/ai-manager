import { useStoredState } from './useStoredState';

export type TColumn = {
  width: number;
  min: number;
  max: number;
  setWidth: (width: number) => void;
  reset: () => void;
};

/** Width of a column, always within `min`–`max` and remembered after the app closes. */
export function useColumnWidth(name: string, initial: number, min: number, max: number): TColumn {
  const [stored, setStored] = useStoredState<string>(name, String(initial));
  const clamp = (n: number) => Math.round(Math.min(max, Math.max(min, n)));
  return {
    width: clamp(Number(stored) || initial),
    min,
    max,
    setWidth: (width) => setStored(String(clamp(width))),
    reset: () => setStored(String(initial)),
  };
}
