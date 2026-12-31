import { useCallback, useEffect, useRef, useState } from 'react';
import { myFriends } from './friends.js';

export function useFriendList(accountId) {
  const current = useRef(null);
  const [result, setResult] = useState(null);

  const reload = useCallback(async () => {
    if (!accountId) return;
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;

    setResult(previous => ({
      accountId,
      rows: previous?.accountId === accountId ? previous.rows : null,
      error: '',
    }));
    try {
      const rows = await myFriends(controller.signal);
      if (!controller.signal.aborted) setResult({ accountId, rows, error: '' });
    } catch (error) {
      if (!controller.signal.aborted) {
        setResult(previous => ({ ...previous, error: error.message }));
      }
    }
  }, [accountId]);

  useEffect(() => {
    if (!accountId) return undefined;
    void reload();
    const resume = () => { if (!document.hidden) void reload(); };
    document.addEventListener('visibilitychange', resume);
    return () => {
      current.current?.abort();
      document.removeEventListener('visibilitychange', resume);
    };
  }, [accountId, reload]);

  const visible = accountId && result?.accountId === accountId ? result : null;
  return { rows: visible?.rows ?? null, error: visible?.error ?? '', reload };
}
