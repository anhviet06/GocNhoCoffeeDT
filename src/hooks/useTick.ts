import { useEffect, useState } from 'react';

/** Tick mỗi `intervalMs` ms, trả về `Date.now()`. Dùng cho timer realtime. */
export function useTick(intervalMs = 1000): number {
   const [now, setNow] = useState(() => Date.now());
   useEffect(() => {
      const id = setInterval(() => setNow(Date.now()), intervalMs);
      return () => clearInterval(id);
   }, [intervalMs]);
   return now;
}
