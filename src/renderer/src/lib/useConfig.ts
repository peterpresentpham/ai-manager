import { useCallback, useEffect, useState } from 'react';
import type { TConfig } from '../../../shared/types';
import { errorText } from './utils';

/** Đọc cấu hình của một tài khoản. Không trả cấu hình của tài khoản trước trong lúc đang đọc tài khoản mới. */
export function useConfig(profileId: string) {
  const [loaded, setLoaded] = useState<{
    profileId: string;
    config: TConfig | null;
    error: string;
  } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!profileId) return;
    let stale = false;
    window.api.readConfig(profileId).then(
      (config) => !stale && setLoaded({ profileId, config, error: '' }),
      (e) => !stale && setLoaded({ profileId, config: null, error: errorText(e) })
    );
    return () => {
      stale = true;
    };
  }, [profileId, version]);

  const current = loaded?.profileId === profileId ? loaded : null;
  return {
    config: current?.config ?? null,
    error: current?.error ?? '',
    reload: useCallback(() => setVersion((n) => n + 1), []),
  };
}
