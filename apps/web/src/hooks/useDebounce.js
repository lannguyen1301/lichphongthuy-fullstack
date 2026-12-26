import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * Trì hoãn cập nhật một giá trị cho tới khi người dùng ngừng thay đổi sau `delayMs`.
 * Phục vụ ô tìm kiếm năm/danh sách trong BentoPicker, QuickSearch (Ctrl+K) và ô nhập SIM.
 *
 * @template T
 * @param {T} value
 * @param {number} [delayMs=300]
 * @returns {T}
 */
export function useDebounce(value, delayMs = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    if (delayMs <= 0) {
      setDebouncedValue(value);
      return undefined;
    }

    const timerId = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(timerId);
  }, [value, delayMs]);

  return delayMs <= 0 ? value : debouncedValue;
}

/**
 * Tạo hàm callback đã debounce ổn định tham chiếu, hỗ trợ `.cancel()` và `.flush()`.
 * Tự động dọn timer khi component unmount.
 *
 * @template {(...args: any[]) => any} T
 * @param {T} callback
 * @param {number} [delayMs=300]
 */
export function useDebouncedCallback(callback, delayMs = 300) {
  const callbackRef = useRef(callback);
  const timerRef = useRef(null);
  const pendingArgsRef = useRef(null);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingArgsRef.current = null;
  }, []);

  const flush = useCallback(() => {
    if (timerRef.current !== null && pendingArgsRef.current !== null) {
      const args = pendingArgsRef.current;
      cancel();
      callbackRef.current?.(...args);
    }
  }, [cancel]);

  useEffect(() => cancel, [cancel]);

  return useMemo(() => {
    const invoke = (...args) => {
      if (delayMs <= 0) {
        cancel();
        callbackRef.current?.(...args);
        return;
      }

      pendingArgsRef.current = args;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const latestArgs = pendingArgsRef.current;
        pendingArgsRef.current = null;
        if (latestArgs) {
          callbackRef.current?.(...latestArgs);
        }
      }, delayMs);
    };

    invoke.cancel = cancel;
    invoke.flush = flush;
    return invoke;
  }, [delayMs, cancel, flush]);
}

export default useDebounce;
