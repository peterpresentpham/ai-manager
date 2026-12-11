import { useState } from 'react';

/** Multi-selection of list rows. It is cleared when `resetKey` changes. */
export function useSelection(resetKey: string) {
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  /** The row last clicked, where a Shift-click range starts. */
  const [anchor, setAnchor] = useState('');

  function clear() {
    setSelecting(false);
    setPicked(new Set());
    setAnchor('');
  }

  const [shownKey, setShownKey] = useState(resetKey);
  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    clear();
  }

  /** `range` picks every row from the anchor to `key`, following the order of `keys`. */
  function pick(key: string, keys: string[], range: boolean) {
    setSelecting(true);
    const next = new Set(picked);
    const from = keys.indexOf(anchor);
    const to = keys.indexOf(key);
    if (range && from >= 0)
      keys.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((k) => next.add(k));
    else if (!next.delete(key)) next.add(key);
    setPicked(next);
    setAnchor(key);
  }

  return {
    selecting,
    picked,
    pick,
    clear,
    start: () => setSelecting(true),
    setAll: (keys: string[]) => setPicked(new Set(keys)),
  };
}
