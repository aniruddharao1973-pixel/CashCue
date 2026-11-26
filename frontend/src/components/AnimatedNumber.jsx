import React, { useEffect, useRef, useState } from 'react';
import { formatCurrency } from '../utils/format';

export default function AnimatedNumber({ value = 0, currency = 'INR', prefix = '' }) {
  const target = Number(value || 0);
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const start = prevRef.current;
    const diff = target - start;
    if (Math.abs(diff) < 0.01) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }

    let rafId;
    const duration = 520;
    const startedAt = performance.now();

    const step = (now) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + diff * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target]);

  return (
    <span className="tabular">
      {prefix}
      {formatCurrency(display, currency)}
    </span>
  );
}
