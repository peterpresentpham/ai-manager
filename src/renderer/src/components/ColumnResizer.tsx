import { useRef } from 'react';
import type { TColumn } from '../lib/useColumnWidth';

/**
 * Drag handle on the right edge of a grid column. Drag to resize, double-click to reset,
 * or use the arrow keys. `index` is the column position, starting at 0.
 */
export function ColumnResizer({
  index,
  label,
  column,
}: {
  index: number;
  label: string;
  column: TColumn;
}) {
  const start = useRef({ x: 0, width: 0 });

  /** Width on screen, which can be smaller than the chosen width when the window is narrow. */
  function shownWidth(handle: HTMLElement) {
    const columns = getComputedStyle(handle.parentElement!).gridTemplateColumns.split(' ');
    return parseFloat(columns[index] ?? '') || column.width;
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={column.width}
      aria-valuemin={column.min}
      aria-valuemax={column.max}
      tabIndex={0}
      // sits on top of the divider between two columns without taking a grid cell
      style={{ gridColumn: `${index + 1} / ${index + 2}`, gridRow: '1 / 2' }}
      className="no-drag absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-[3px] after:w-0.5 hover:after:bg-primary focus-visible:after:bg-primary active:after:bg-primary"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        // do not select text while dragging
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, width: shownWidth(e.currentTarget) };
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        column.setWidth(start.current.width + e.clientX - start.current.x);
      }}
      onDoubleClick={column.reset}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowLeft' ? -10 : e.key === 'ArrowRight' ? 10 : 0;
        if (step) column.setWidth(shownWidth(e.currentTarget) + step);
      }}
    />
  );
}
