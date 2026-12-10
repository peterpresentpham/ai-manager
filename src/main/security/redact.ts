const HIDDEN = '••••';

const PATTERNS: [RegExp, string][] = [
  // Authorization: Bearer xxx
  [/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, `$1 ${HIDDEN}`],
  // TOKEN=xxx, --api-key xxx, password: "xxx"
  [
    /((?:token|secret|passw(?:or)?d|api[-_]?key|access[-_]?key)[A-Za-z0-9_-]*(?:\s*[=:]\s*|\s+)["']?)(?!bearer\b|basic\b|\$)[^\s"'&;]{4,}/gi,
    `$1${HIDDEN}`,
  ],
  // common key formats appearing on their own
  [/\b(?:sk-|ghp_|gho_|github_pat_|xox[abpr]-|AKIA|AIza)[A-Za-z0-9_-]{10,}/g, HIDDEN],
  // user:password@host
  [/(\/\/)[^/\s:@]+:[^/\s@]+@/g, `$1${HIDDEN}@`],
  // URL query parameters
  [/(https?:\/\/[^\s"'?]+)\?[^\s"']+/g, `$1?${HIDDEN}`],
];

/**
 * Masks parts that look like passwords or tokens. It matches patterns, so it cannot catch every
 * case.
 */
export function redact(text: string): string {
  return PATTERNS.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}

const SECRET_NAME = /key|token|secret|passw|pwd|auth|credential|cookie|header|session|webhook|dsn/i;

/**
 * Masks secrets in a JSON value. If a field name looks like it holds a secret, the whole string is
 * masked; otherwise patterns are masked as in `redact`. Numbers and booleans are kept.
 */
export function mask(value: unknown, name = ''): unknown {
  if (typeof value === 'string') {
    // MAX_..._TOKENS=8000 is a count limit, not a login token
    if (/tokens$/i.test(name) && /^\d+$/.test(value)) return value;
    return SECRET_NAME.test(name) ? HIDDEN : redact(value);
  }
  if (Array.isArray(value)) return value.map((item) => mask(item, name));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [
        key,
        mask(inner, SECRET_NAME.test(name) ? name : key),
      ])
    );
  }
  return value;
}
