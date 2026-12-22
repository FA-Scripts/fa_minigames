import React, { useLayoutEffect, useRef, useState } from "react";
import previewData from "./preview-data.json";

// The panels are designed in pixels for a 1920x1080 screen.
const baseWidth = 1920;
const baseHeight = 1080;
const screenMargin = 12;

// Enlarges the running game in proportion to the player's resolution, times
// the configured multiplier, but never beyond what fits on the screen.
export function ScaledStage({ multiplier, children }: { multiplier: unknown; children: React.ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const requested = Number(multiplier) || previewData.fallbackScale;

  useLayoutEffect(() => {
    const node = stage.current;
    const overlay = node?.parentElement;
    if (!node || !overlay) return;
    const update = () => {
      const { offsetWidth, offsetHeight } = node;
      if (!offsetWidth || !offsetHeight) return;
      const padding = Number.parseFloat(getComputedStyle(overlay).paddingTop) || 0;
      const resolution = Math.max(1, Math.min(window.innerWidth / baseWidth, window.innerHeight / baseHeight));
      setScale(Math.min(
        resolution * requested,
        (window.innerWidth - screenMargin * 2) / offsetWidth,
        (window.innerHeight - padding - screenMargin * 2) / offsetHeight,
      ));
    };
    update();
    // offsetWidth/offsetHeight ignore transforms, so this cannot loop.
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [requested]);

  return (
    <div ref={stage} className="game-session" style={scale === 1 ? undefined : { transform: `scale(${scale})` }}>
      {children}
    </div>
  );
}
