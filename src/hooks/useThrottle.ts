// useThrottle Hook
// 用于节流值的更新，避免过于频繁的渲染

import { useEffect, useState } from 'react';

/**
 * 节流 Hook
 *
 * @param value - 需要节流的值
 * @param delay - 延迟时间（毫秒）
 * @returns 节流后的值
 *
 * @example
 * const throttledLayoutVersion = useThrottle(layoutVersion, 200);
 */
export function useThrottle<T>(value: T, delay: number): T {
  const [throttledValue, setThrottledValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setThrottledValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return throttledValue;
}
