import { useEffect, useRef, useState } from "react";

// Reactions can land 3 at a time; reveal them one by one so the wall reads as a live stream.
export default function useReveal(items, gap = 350) {
  const [shown, setShown] = useState([]);
  const queue = useRef([]);
  const seen = useRef(new Set());
  useEffect(() => {
    if (!items.length) {
      queue.current = [];
      seen.current = new Set();
      setShown([]);
      return;
    }
    for (const it of items) {
      if (!seen.current.has(it.id)) {
        seen.current.add(it.id);
        queue.current.push(it);
      }
    }
  }, [items]);
  useEffect(() => {
    const t = setInterval(() => {
      const next = queue.current.shift();
      if (next) setShown((s) => [...s, { ...next, revealedAt: Date.now() }]);
    }, gap);
    return () => clearInterval(t);
  }, [gap]);
  return shown;
}
