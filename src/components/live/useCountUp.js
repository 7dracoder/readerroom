import { useEffect, useRef, useState } from "react";

// Animates a number toward `value` over `ms`.
export default function useCountUp(value, ms = 450, delay = 0) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    let raf;
    let start;
    const a = from.current;
    const t = setTimeout(() => {
      const step = (now) => {
        start ??= now;
        const k = Math.min(1, (now - start) / ms);
        const v = a + (value - a) * (1 - Math.pow(1 - k, 3));
        setShown(v);
        from.current = v;
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [value, ms, delay]);
  return Math.round(shown);
}
