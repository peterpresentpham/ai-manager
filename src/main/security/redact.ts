const HIDDEN = '••••';

const PATTERNS: [RegExp, string][] = [
  // Authorization: Bearer xxx
  [/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, `$1 ${HIDDEN}`],
  // TOKEN=xxx, --api-key xxx, password: "xxx"
  [
    /((?:token|secret|passw(?:or)?d|api[-_]?key|access[-_]?key)[A-Za-z0-9_-]*(?:\s*[=:]\s*|\s+)["']?)(?!bearer\b|basic\b|\$)[^\s"'&;]{4,}/gi,
    `$1${HIDDEN}`,
  ],
  // các dạng khoá phổ biến đứng một mình
  [/\b(?:sk-|ghp_|gho_|github_pat_|xox[abpr]-|AKIA|AIza)[A-Za-z0-9_-]{10,}/g, HIDDEN],
  // user:password@host
  [/(\/\/)[^/\s:@]+:[^/\s@]+@/g, `$1${HIDDEN}@`],
  // tham số trên URL
  [/(https?:\/\/[^\s"'?]+)\?[^\s"']+/g, `$1?${HIDDEN}`],
];

/** Che những đoạn trông giống mật khẩu hoặc token. Nhận dạng theo mẫu nên không bắt được mọi trường hợp. */
export function redact(text: string): string {
  return PATTERNS.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}

const SECRET_NAME = /key|token|secret|passw|pwd|auth|credential|cookie|header|session|webhook|dsn/i;

/**
 * Che bí mật trong một giá trị JSON. Tên trường trông giống chỗ chứa bí mật thì che cả chuỗi,
 * còn lại che theo mẫu như `redact`. Số và true/false giữ nguyên.
 */
export function mask(value: unknown, name = ''): unknown {
  if (typeof value === 'string') {
    // MAX_..._TOKENS=8000 là giới hạn số lượng, không phải token đăng nhập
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
