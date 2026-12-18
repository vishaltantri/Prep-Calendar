/**
 * Decorative background for the landing page only.
 * CSS-only: dot grid with a radial mask plus blurred brand-colour glows.
 * Fixed to the viewport so it also covers the area behind the navbar.
 * Colours come from theme CSS variables in app/globals.css.
 */
export function AnimatedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pc-animated-bg pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden"
    >
      <div className="pc-grid-mask">
        <div className="pc-grid" />
      </div>
      <div className="pc-glow pc-glow-blue-1" />
      <div className="pc-glow pc-glow-blue-2" />
      <div className="pc-glow pc-glow-accent" />
    </div>
  );
}
