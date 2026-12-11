/* =====================================================================
   liquid-glass.js · GPU-Lite Liquid Glass Tier Manager
   · Uses single-pass hardware-composited CSS backdrop-filter (Tier B)
     instead of heavy multi-pass SVG feDisplacementMap filters on scroll.
   · Automatically respects `prefers-reduced-transparency: reduce` (Tier C).
   ===================================================================== */

const REDUCED_TRANSPARENCY = window.matchMedia("(prefers-reduced-transparency: reduce)");

export const LiquidGlass = {
  tier: "b",

  detect() {
    if (REDUCED_TRANSPARENCY.matches) return "c";
    const supportsBackdrop =
      window.CSS &&
      (CSS.supports("backdrop-filter", "blur(1px)") ||
        CSS.supports("-webkit-backdrop-filter", "blur(1px)"));
    return supportsBackdrop ? "b" : "c";
  },

  init() {
    this.root = document.documentElement;
    this.applyTier();
    if (REDUCED_TRANSPARENCY.addEventListener) {
      REDUCED_TRANSPARENCY.addEventListener("change", () => this.applyTier());
    }
  },

  applyTier() {
    this.tier = this.detect();
    this.root.dataset.tier = this.tier;
  },

  refreshAll() {
    // Pure CSS GPU-composited glass requires zero JS layout reads or SVG rebuilds.
  },
};
