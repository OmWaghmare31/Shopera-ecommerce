import { useEffect, useState } from 'react';

/** useState that is saved to localStorage, with safe fallbacks if storage is blocked. */
export default function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored !== null ? JSON.parse(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or disabled - keep working in memory */
    }
  }, [key, value]);

  return [value, setValue];
}
