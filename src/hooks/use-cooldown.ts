import { useCallback, useEffect, useState } from "react";

/** Counts down after an action so it can't be repeated straight away. */
export function useCooldown(seconds: number) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  const startCooldown = useCallback(() => setSecondsLeft(seconds), [seconds]);

  return { secondsLeft, startCooldown };
}
