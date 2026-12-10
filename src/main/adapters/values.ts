// Reads values of unknown type from config files.
import type { TSettingValue } from '../../shared/types';
import { redact } from '../security/redact';

export const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
export const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
export const asText = (value: unknown): string => (typeof value === 'string' ? redact(value) : '');

const asLine = (value: unknown): string =>
  typeof value === 'string' ? value : JSON.stringify(value);

/** Converts an already masked value into a shape the UI can display. */
export function toSettingValue(value: unknown): TSettingValue {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return value;
  if (Array.isArray(value)) return value.map(asLine);
  if (value === null) return 'null';
  return Object.entries(asObject(value)).map(([name, inner]) => ({ name, value: asLine(inner) }));
}
