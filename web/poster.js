/* =====================================================================
   poster.js · TokenGlass Swiss-Editorial Poster Studio
   · 100% white-label & zero copyrighted image dependencies
   · Procedural Optical Glass Ribbon on Canvas 2D + optional custom backdrop upload
   · 3 Curated Presets (Obsidian Cyan · Swiss Paper · Emerald Mono) × Dark/Light
   · Supports 9:16 Story (1080×1920) · 3:4 Card (1080×1440) · 16:10 Wide (1280×800)
   · Built-in fitFont() anti-overflow measurement & exact edge-to-edge heatmap
   ===================================================================== */

const FONT_DISPLAY = '"Hubot Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
const FONT_SANS    = '"Mona Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
const FONT_MONO    = '"SF Mono", ui-monospace, Menlo, Consolas, monospace';

const PRESET_ACCENTS = {
  "obsidian-cyan": {
    dark: {
      bg: "#07090D", bg2: "#0D1017",
      primary: "#0ACDE7", primaryRgb: "10, 205, 231",
      secondary: "#F3B81B", secondaryRgb: "243, 184, 27",
      mint: "#7FD3B4",
      goldStops: ["#FFF1B8", "#F6C63A", "#E59A0C", "#FFD76A"],
      hmDefault: ["rgba(243,241,234,0.065)", "#113D48", "#0A6A80", "#089CB8", "#0ACDE7"],
    },
    light: {
      bg: "#F7F6F2", bg2: "#EFEDE6",
      primary: "#05768A", primaryRgb: "5, 118, 138",
      secondary: "#8A6508", secondaryRgb: "196, 145, 12",
      mint: "#0E7C5A",
      goldStops: ["#8A6508", "#B3860B", "#D99E0C", "#9E7308"],
      hmDefault: ["rgba(30,33,39,0.065)", "#BEEEF6", "#6AD9EE", "#13B1CF", "#05768A"],
    },
  },
  "swiss-paper": {
    dark: {
      bg: "#0B0D11", bg2: "#12151C",
      primary: "#FF6B4A", primaryRgb: "255, 107, 74",
      secondary: "#60A5FA", secondaryRgb: "96, 165, 250",
      mint: "#7FD3B4",
      goldStops: ["#FFD4C9", "#FF8669", "#E24A2B", "#FFA48E"],
      hmDefault: ["rgba(243,241,234,0.065)", "#4C1D15", "#7F2B1B", "#BC3E24", "#FF6B4A"],
    },
    light: {
      bg: "#F8F7F3", bg2: "#EFECE4",
      primary: "#C43618", primaryRgb: "226, 74, 43",
      secondary: "#1D4ED8", secondaryRgb: "37, 99, 235",
      mint: "#0E7C5A",
      goldStops: ["#A82A10", "#D13D1E", "#E24A2B", "#9A240E"],
      hmDefault: ["rgba(30,33,39,0.065)", "#FBD6CB", "#F4A088", "#E56544", "#B92F14"],
    },
  },
  "emerald-mono": {
    dark: {
      bg: "#070C0A", bg2: "#0E1613",
      primary: "#34D399", primaryRgb: "16, 185, 129",
      secondary: "#FBBF24", secondaryRgb: "245, 158, 11",
      mint: "#6EE7B7",
      goldStops: ["#FEF3C7", "#FBBF24", "#D97706", "#FDE68A"],
      hmDefault: ["rgba(243,241,234,0.065)", "#134033", "#176C53", "#1FA079", "#34D399"],
    },
    light: {
      bg: "#F5F7F6", bg2: "#E9EFEC",
      primary: "#047857", primaryRgb: "16, 185, 129",
      secondary: "#B45309", secondaryRgb: "217, 119, 6",
      mint: "#059669",
      goldStops: ["#92400E", "#B45309", "#D97706", "#78350F"],
      hmDefault: ["rgba(30,33,39,0.065)", "#BBF0DC", "#6FD9B5", "#1CB383", "#067A56"],
    },
  },
};

function buildPalette(theme, preset) {
  const isDark = theme !== "light";
  const pr = PRESET_ACCENTS[preset] || PRESET_ACCENTS["obsidian-cyan"];
  const acc = isDark ? pr.dark : pr.light;

  if (isDark) {
    return {
      isDark: true,
      bg: acc.bg,
      bg2: acc.bg2,
      grid: "rgba(243, 241, 234, 0.032)",
      ink1: "#F3F1EA",
      ink2: "rgba(243, 241, 234, 0.72)",
      ink3: "rgba(243, 241, 234, 0.44)",
      line: "rgba(243, 241, 234, 0.13)",
      lineSoft: "rgba(243, 241, 234, 0.075)",
      cyan: acc.primary,
      primaryRgb: acc.primaryRgb,
      gold: acc.secondary,
      secondaryRgb: acc.secondaryRgb,
      mint: acc.mint,
      goldStops: acc.goldStops,
      dockBg1: "rgba(255, 255, 255, 0.068)",
      dockBg2: "rgba(255, 255, 255, 0.025)",
      dockBorder: "rgba(243, 241, 234, 0.14)",
      pillBg: "rgba(255, 255, 255, 0.075)",
      trackBg: "rgba(243, 241, 234, 0.085)",
      hm: {
        default: acc.hmDefault,
        GPT:     ["rgba(243,241,234,0.065)", "#184E3E", "#217B60", "#2CAE86", "#4CE0B3"],
        Claude:  ["rgba(243,241,234,0.065)", "#5A2D1E", "#8A442B", "#BF633E", "#EC8B63"],
        Gemini:  ["rgba(243,241,234,0.065)", "#3B2960", "#5B3D96", "#835AD0", "#B28DF7"],
      },
      family: {
        Claude: { 4: "#BF4E2C", 3: "#E0724B", 2: "#ED9A77", 1: "#F5C1A7" },
        GPT:    { 4: "#168A68", 3: "#25B58B", 2: "#5AD2AE", 1: "#98E5CC" },
        Gemini: { 4: "#7B47DC", 3: "#9D6EF2", 2: "#BA94F8", 1: "#D7C0FC" },
        Other:  { 4: "#4F6BD6", 3: "#7590EC", 2: "#9DB2F5", 1: "#C6D3FA" },
      },
      effort: {
        max: "#6A75F5", high: "#409BFF", medium: acc.primary, low: "#72D6E6", off: "#6F7685", unset: "#4A505E",
      },
    };
  }

  return {
    isDark: false,
    bg: acc.bg,
    bg2: acc.bg2,
    grid: "rgba(30, 33, 39, 0.04)",
    ink1: "#1E2127",
    ink2: "#4A4F59",
    ink3: "#757A85",
    line: "#DFDCD2",
    lineSoft: "rgba(30, 33, 39, 0.08)",
    cyan: acc.primary,
    primaryRgb: acc.primaryRgb,
    gold: acc.secondary,
    secondaryRgb: acc.secondaryRgb,
    mint: acc.mint,
    goldStops: acc.goldStops,
    dockBg1: "rgba(255, 255, 255, 0.86)",
    dockBg2: "rgba(255, 255, 255, 0.58)",
    dockBorder: "#DFDCD2",
    pillBg: "rgba(30, 33, 39, 0.055)",
    trackBg: "rgba(30, 33, 39, 0.075)",
    hm: {
      default: acc.hmDefault,
      GPT:     ["rgba(30,33,39,0.065)", "#B5E8D6", "#6CD2AE", "#26B283", "#0B7D58"],
      Claude:  ["rgba(30,33,39,0.065)", "#F7CCB9", "#EC9F7E", "#DC7147", "#AE4720"],
      Gemini:  ["rgba(30,33,39,0.065)", "#E1D0FA", "#BD9DF4", "#9164E6", "#6636C7"],
    },
    family: {
      Claude: { 4: "#9B3A1E", 3: "#C95B37", 2: "#E18562", 1: "#F0B699" },
      GPT:    { 4: "#0B6E52", 3: "#129B76", 2: "#44C49F", 1: "#8CE0C5" },
      Gemini: { 4: "#5C2FA8", 3: "#7F4FDB", 2: "#A57EEF", 1: "#CEB5FA" },
      Other:  { 4: "#384FA8", 3: "#516BC9", 2: "#7D94DF", 1: "#B2C2F0" },
    },
    effort: {
      max: "#3C46C6", high: "#2E73D9", medium: acc.primary, low: "#49B5C9", off: "#9AA2B1", unset: "#C2C7D0",
    },
  };
}

let grainPatternCanvas = null;

function getGrainTile() {
  if (grainPatternCanvas) return grainPatternCanvas;
  const c = document.createElement("canvas");
  c.width = 140;
  c.height = 140;
  const g = c.getContext("2d");
  const img = g.createImageData(140, 140);
  const d = img.data;
  let seed = 1337;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed & 255;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 16;
  }
  g.putImageData(img, 0, 0);
  grainPatternCanvas = c;
  return c;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function makeGoldGradient(ctx, x, y, w, pal) {
  const g = ctx.createLinearGradient(x, y, x + w, y + 20);
  g.addColorStop(0, pal.goldStops[0]);
  g.addColorStop(0.38, pal.goldStops[1]);
  g.addColorStop(0.70, pal.goldStops[2]);
  g.addColorStop(1, pal.goldStops[3]);
  return g;
}

function fitFont(ctx, text, maxW, { weight = 700, maxSize = 48, minSize = 18, family = FONT_DISPLAY } = {}) {
  let sz = maxSize;
  while (sz > minSize) {
    ctx.font = `${weight} ${sz}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    sz -= 2;
  }
  ctx.font = `${weight} ${sz}px ${family}`;
  let out = text;
  if (ctx.measureText(out).width > maxW) {
    while (out.length > 2 && ctx.measureText(out + "…").width > maxW) {
      out = out.slice(0, -1);
    }
    out += "…";
  }
  return { size: sz, text: out, width: ctx.measureText(out).width };
}

function drawTrackedText(ctx, text, x, y, tracking = 0, align = "left") {
  if (!tracking) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.textAlign = "left";
    return ctx.measureText(text).width;
  }
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
  let curX = align === "right" ? x - totalW : align === "center" ? x - totalW / 2 : x;
  ctx.textAlign = "left";
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, curX, y);
    curX += widths[idx] + tracking;
  });
  return totalW;
}

/* Procedural Multi-Layer Optical Glass Ribbon (Zero external bitmap required!) */
function drawOpticalRibbon(ctx, W, H, pal, horizonY) {
  ctx.save();
  const isDark = pal.isDark;
  const amp = H > W ? 135 : 92;
  const bandY = horizonY - (H > W ? 55 : 24);

  // Soft diffused refraction glow pools along ribbon trajectory
  const poolA = ctx.createRadialGradient(W * 0.22, bandY - amp * 0.2, 10, W * 0.22, bandY - amp * 0.2, W * 0.46);
  poolA.addColorStop(0, `rgba(${pal.primaryRgb}, ${isDark ? 0.22 : 0.16})`);
  poolA.addColorStop(0.55, `rgba(${pal.primaryRgb}, ${isDark ? 0.06 : 0.04})`);
  poolA.addColorStop(1, `rgba(${pal.primaryRgb}, 0)`);
  ctx.fillStyle = poolA;
  ctx.fillRect(0, 0, W, H);

  const poolB = ctx.createRadialGradient(W * 0.80, bandY + amp * 0.15, 10, W * 0.80, bandY + amp * 0.15, W * 0.44);
  poolB.addColorStop(0, `rgba(${pal.secondaryRgb}, ${isDark ? 0.19 : 0.14})`);
  poolB.addColorStop(0.55, `rgba(${pal.secondaryRgb}, ${isDark ? 0.05 : 0.035})`);
  poolB.addColorStop(1, `rgba(${pal.secondaryRgb}, 0)`);
  ctx.fillStyle = poolB;
  ctx.fillRect(0, 0, W, H);

  // Layered frosted glass Bezier ribbons
  const layers = [
    { dy: -36, thick: H > W ? 105 : 74, alpha: isDark ? 0.15 : 0.13, shift: 0 },
    { dy: 4,   thick: H > W ? 72 : 52,  alpha: isDark ? 0.21 : 0.17, shift: 26 },
    { dy: 38,  thick: H > W ? 36 : 26,  alpha: isDark ? 0.14 : 0.11, shift: -18 },
  ];

  for (const ly of layers) {
    const y0 = bandY + ly.dy;
    const grad = ctx.createLinearGradient(0, y0 - amp, W, y0 + amp);
    grad.addColorStop(0, `rgba(${pal.primaryRgb}, 0)`);
    grad.addColorStop(0.18, `rgba(${pal.primaryRgb}, ${ly.alpha})`);
    grad.addColorStop(0.52, isDark ? `rgba(255, 255, 255, ${ly.alpha * 0.72})` : `rgba(255, 255, 255, ${ly.alpha * 1.15})`);
    grad.addColorStop(0.82, `rgba(${pal.secondaryRgb}, ${ly.alpha})`);
    grad.addColorStop(1, `rgba(${pal.secondaryRgb}, 0)`);

    ctx.beginPath();
    ctx.moveTo(-40, y0 + amp * 0.45);
    ctx.bezierCurveTo(
      W * 0.26 + ly.shift, y0 - amp * 0.92,
      W * 0.56 - ly.shift, y0 + amp * 0.96,
      W + 40, y0 - amp * 0.48
    );
    ctx.lineTo(W + 40, y0 - amp * 0.48 + ly.thick);
    ctx.bezierCurveTo(
      W * 0.56 - ly.shift, y0 + amp * 0.96 + ly.thick,
      W * 0.26 + ly.shift, y0 - amp * 0.92 + ly.thick,
      -40, y0 + amp * 0.45 + ly.thick
    );
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Specular optical glass edge hairline
    const edgeGrad = ctx.createLinearGradient(0, y0, W, y0);
    edgeGrad.addColorStop(0, `rgba(${pal.primaryRgb}, 0)`);
    edgeGrad.addColorStop(0.24, `rgba(${pal.primaryRgb}, ${isDark ? 0.55 : 0.36})`);
    edgeGrad.addColorStop(0.52, isDark ? "rgba(255, 255, 255, 0.42)" : "rgba(255, 255, 255, 0.75)");
    edgeGrad.addColorStop(0.78, `rgba(${pal.secondaryRgb}, ${isDark ? 0.52 : 0.34})`);
    edgeGrad.addColorStop(1, `rgba(${pal.secondaryRgb}, 0)`);

    ctx.beginPath();
    ctx.moveTo(-40, y0 + amp * 0.45);
    ctx.bezierCurveTo(
      W * 0.26 + ly.shift, y0 - amp * 0.92,
      W * 0.56 - ly.shift, y0 + amp * 0.96,
      W + 40, y0 - amp * 0.48
    );
    ctx.strokeStyle = edgeGrad;
    ctx.lineWidth = ly.thick > 60 ? 1.8 : 1.0;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCustomArt(ctx, W, H, pal, horizonY, bgArtImg) {
  if (!bgArtImg || !bgArtImg.naturalWidth) return;
  const imgRatio = bgArtImg.naturalWidth / bgArtImg.naturalHeight;
  const isTall = H > W;
  if (isTall) {
    const bandW = W;
    const bandH = Math.round(W / imgRatio);
    const bandY = Math.round(horizonY - bandH * 0.54);
    const tmp = document.createElement("canvas");
    tmp.width = bandW;
    tmp.height = bandH;
    const tctx = tmp.getContext("2d");
    tctx.drawImage(bgArtImg, 0, 0, bandW, bandH);
    tctx.globalCompositeOperation = "destination-in";
    const mask = tctx.createLinearGradient(0, 0, 0, bandH);
    mask.addColorStop(0, "rgba(0,0,0,0)");
    mask.addColorStop(0.24, "rgba(0,0,0,1)");
    mask.addColorStop(0.76, "rgba(0,0,0,1)");
    mask.addColorStop(1, "rgba(0,0,0,0)");
    tctx.fillStyle = mask;
    tctx.fillRect(0, 0, bandW, bandH);
    ctx.save();
    ctx.globalAlpha = pal.isDark ? 0.72 : 0.78;
    ctx.drawImage(tmp, 0, bandY);
    ctx.restore();
  } else {
    ctx.save();
    const canvasRatio = W / H;
    let dw, dh, dx, dy;
    if (imgRatio > canvasRatio) {
      dh = H; dw = H * imgRatio; dx = (W - dw) / 2; dy = 0;
    } else {
      dw = W; dh = W / imgRatio; dx = 0; dy = (H - dh) / 2;
    }
    ctx.globalAlpha = pal.isDark ? 0.52 : 0.68;
    ctx.drawImage(bgArtImg, dx, dy, dw, dh);
    ctx.restore();

    ctx.save();
    const veil = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.14, W * 0.5, H * 0.45, W * 0.65);
    if (pal.isDark) {
      veil.addColorStop(0, "rgba(7, 9, 13, 0.64)");
      veil.addColorStop(0.75, "rgba(7, 9, 13, 0.28)");
      veil.addColorStop(1, "rgba(7, 9, 13, 0.10)");
    } else {
      veil.addColorStop(0, "rgba(247, 246, 242, 0.58)");
      veil.addColorStop(0.75, "rgba(247, 246, 242, 0.22)");
      veil.addColorStop(1, "rgba(247, 246, 242, 0.06)");
    }
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawBackdrop(ctx, W, H, pal, horizonY, backdropMode, customArtImg) {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, pal.bg2);
  bgGrad.addColorStop(0.32, pal.bg);
  bgGrad.addColorStop(1, pal.bg);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  if (backdropMode === "custom" && customArtImg) {
    drawCustomArt(ctx, W, H, pal, horizonY, customArtImg);
  } else if (backdropMode !== "grid") {
    drawOpticalRibbon(ctx, W, H, pal, horizonY);
  }

  // Architectural 56px hairline grid
  ctx.save();
  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  const step = 56;
  ctx.beginPath();
  for (let gx = step; gx < W; gx += step) {
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, H);
  }
  for (let gy = step; gy < H; gy += step) {
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(W, gy + 0.5);
  }
  ctx.stroke();
  ctx.restore();

  // Precision vector orbital telemetry arcs & corner crosshairs
  ctx.save();
  const arcG = ctx.createLinearGradient(W * 0.6, 0, W, H * 0.4);
  arcG.addColorStop(0, `rgba(${pal.primaryRgb}, ${pal.isDark ? 0.28 : 0.18})`);
  arcG.addColorStop(1, `rgba(${pal.secondaryRgb}, ${pal.isDark ? 0.24 : 0.16})`);
  ctx.strokeStyle = arcG;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(W * 0.94, H * 0.08, W * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([4, 8]);
  ctx.strokeStyle = pal.lineSoft;
  ctx.beginPath();
  ctx.arc(W * 0.94, H * 0.08, W * 0.23, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1;
  const corners = [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy); ctx.lineTo(cx + 7, cy);
    ctx.moveTo(cx, cy - 7); ctx.lineTo(cx, cy + 7);
    ctx.stroke();
  }

  // Subtle matte grain on dark canvases
  if (pal.isDark) {
    const pat = ctx.createPattern(getGrainTile(), "repeat");
    if (pat) {
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  }
  ctx.restore();
}

function drawHorizonRule(ctx, x, y, w, pal, accentGlow = false) {
  ctx.save();
  if (accentGlow) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, pal.cyan);
    g.addColorStop(0.45, pal.line);
    g.addColorStop(0.78, pal.line);
    g.addColorStop(1, pal.gold);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, 1.5);
  } else {
    ctx.fillStyle = pal.line;
    ctx.fillRect(x, y, w, 1);
  }
  ctx.restore();
}

function drawPrismEmblem(ctx, x, y, size, pal) {
  ctx.save();
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size * 0.46;
  const ir = size * 0.24;
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  g.addColorStop(0, pal.cyan);
  g.addColorStop(1, pal.gold);

  // Outer faceted prism diamond
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.strokeStyle = g;
  ctx.lineWidth = Math.max(2, size * 0.075);
  ctx.lineJoin = "round";
  ctx.stroke();

  // Inner glass facet
  ctx.beginPath();
  ctx.moveTo(cx, cy - ir);
  ctx.lineTo(cx + ir, cy);
  ctx.lineTo(cx, cy + ir);
  ctx.lineTo(cx - ir, cy);
  ctx.closePath();
  ctx.fillStyle = `rgba(${pal.primaryRgb}, 0.24)`;
  ctx.fill();
  ctx.strokeStyle = g;
  ctx.lineWidth = Math.max(1.1, size * 0.04);
  ctx.stroke();

  // Optical axis highlight
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.strokeStyle = `rgba(${pal.secondaryRgb}, 0.45)`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawMasthead(ctx, x, y, w, pal, brandName, rightText, compact = false) {
  ctx.save();
  const iconSz = compact ? 28 : 36;
  const centerY = y + iconSz / 2;
  drawPrismEmblem(ctx, x, y, iconSz, pal);

  ctx.fillStyle = pal.ink1;
  ctx.font = `750 ${compact ? 21 : 26}px ${FONT_DISPLAY}`;
  ctx.textBaseline = "middle";
  ctx.fillText(brandName || "TokenGlass", x + iconSz + (compact ? 10 : 14), centerY + 1);

  ctx.fillStyle = pal.ink3;
  ctx.font = `600 ${compact ? 14 : 16.5}px ${FONT_MONO}`;
  ctx.textBaseline = "middle";
  drawTrackedText(ctx, rightText, x + w, centerY, compact ? 1.6 : 2.2, "right");
  ctx.restore();
}

function drawKicker(ctx, x, y, text, pal, fontSize, maxWidth) {
  ctx.save();
  const barW = fontSize >= 20 ? 44 : 32;
  const g = ctx.createLinearGradient(x, y, x + barW, y);
  g.addColorStop(0, pal.cyan);
  g.addColorStop(1, pal.gold);
  ctx.fillStyle = g;
  ctx.fillRect(x, y + fontSize * 0.48, barW, 2.5);

  ctx.fillStyle = pal.cyan;
  ctx.font = `600 ${fontSize}px ${FONT_SANS}`;
  ctx.textBaseline = "top";
  ctx.fillText(text, x + barW + 14, y, maxWidth - barW - 14);
  ctx.restore();
}

function drawSparkline(ctx, x, y, w, h, vals, pal) {
  if (!vals || vals.length < 2) return;
  const maxV = Math.max(...vals, 1);
  ctx.save();
  const pts = vals.map((v, i) => [
    x + (i / (vals.length - 1)) * w,
    y + h - (v / maxV) * (h - 4) - 2,
  ]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], y + h);
  for (const [px, py] of pts) ctx.lineTo(px, py);
  ctx.lineTo(pts[pts.length - 1][0], y + h);
  ctx.closePath();
  const areaG = ctx.createLinearGradient(0, y, 0, y + h);
  areaG.addColorStop(0, `rgba(${pal.primaryRgb}, ${pal.isDark ? 0.24 : 0.16})`);
  areaG.addColorStop(1, `rgba(${pal.primaryRgb}, 0)`);
  ctx.fillStyle = areaG;
  ctx.fill();

  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.strokeStyle = pal.cyan;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  const [lx, ly] = pts[pts.length - 1];
  ctx.beginPath();
  ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = pal.gold;
  ctx.fill();
  ctx.restore();
}

function drawThreeColRail(ctx, x, y, w, h, cols, pal, compact = false) {
  ctx.save();
  drawHorizonRule(ctx, x, y, w, pal, true);

  const colW = w / 3;
  const topPad = compact ? 18 : 26;
  const labelSize = compact ? 12.5 : 15;
  const valMaxSize = compact ? 34 : 46;
  const subSize = compact ? 13.5 : 18;

  cols.forEach((col, i) => {
    const cx = x + i * colW;
    const padL = i === 0 ? 0 : (compact ? 18 : 26);
    const padR = i === 2 ? 0 : (compact ? 14 : 20);
    const innerW = colW - padL - padR;

    if (i > 0) {
      ctx.fillStyle = pal.line;
      ctx.fillRect(cx, y + 1, 1, h - 8);
    }

    ctx.fillStyle = col.eyebrowColor;
    ctx.font = `700 ${labelSize}px ${FONT_MONO}`;
    ctx.textBaseline = "top";
    drawTrackedText(ctx, col.eyebrow, cx + padL, y + topPad, compact ? 1.1 : 1.6, "left");

    const valY = y + topPad + (compact ? 22 : 30);
    const maxSz = col.highlightBoost ? (compact ? 39 : 52) : valMaxSize;
    const fitted = fitFont(ctx, col.value, innerW, {
      weight: 800,
      maxSize: maxSz,
      minSize: col.highlightBoost ? 15 : (compact ? 21 : 28),
      family: FONT_DISPLAY,
    });
    ctx.fillStyle = col.goldGradient
      ? makeGoldGradient(ctx, cx + padL, valY, fitted.width, pal)
      : (col.valueColor || pal.ink1);
    ctx.font = `800 ${fitted.size}px ${FONT_DISPLAY}`;
    ctx.textBaseline = "top";
    ctx.fillText(fitted.text, cx + padL, valY);

    const subY = valY + (col.highlightBoost ? fitted.size : valMaxSize) + (compact ? 10 : 12);
    const subFit = fitFont(ctx, col.sub, innerW, {
      weight: 500,
      maxSize: subSize,
      minSize: 12,
      family: FONT_SANS,
    });
    ctx.fillStyle = col.subColor || pal.ink2;
    ctx.font = `500 ${subFit.size}px ${FONT_SANS}`;
    ctx.fillText(subFit.text, cx + padL, subY);
  });
  ctx.restore();
}

function drawHeatmapSection(ctx, x, y, w, data, pal, lang, compact = false) {
  ctx.save();
  drawHorizonRule(ctx, x, y, w, pal, false);

  const headY = y + (compact ? 18 : 26);
  ctx.fillStyle = pal.ink3;
  ctx.font = `600 ${compact ? 13 : 16}px ${FONT_MONO}`;
  ctx.textBaseline = "top";
  const hmHeading = lang === "zh"
    ? `活跃日历 · 近 ${data.hmTotalDays} 天`
    : `ACTIVITY MATRIX · ${data.hmTotalDays} DAYS`;
  drawTrackedText(ctx, hmHeading, x, headY, compact ? 1.4 : 2.0, "left");

  const rightStr = lang === "zh"
    ? `活跃 ${data.activeDays}/${data.hmTotalDays} 天 (${data.activePctFmt})  ·  峰值 ${data.peakFmt}`
    : `Active ${data.activeDays}/${data.hmTotalDays}d (${data.activePctFmt})  ·  Peak ${data.peakFmt}`;
  const rFit = fitFont(ctx, rightStr, w * 0.56, {
    weight: 600,
    maxSize: compact ? 13.5 : 17.5,
    minSize: 11.5,
    family: FONT_SANS,
  });
  ctx.fillStyle = pal.ink2;
  ctx.font = `600 ${rFit.size}px ${FONT_SANS}`;
  ctx.textAlign = "right";
  ctx.fillText(rFit.text, x + w, headY - 1);
  ctx.textAlign = "left";

  const weeks = Math.max(1, data.hmWeeks);
  const gap = compact ? 4.8 : 7.4;
  const cell = (w - (weeks - 1) * gap) / weeks;
  const monthY = headY + (compact ? 28 : 42);
  const gridY = monthY + (compact ? 20 : 28);

  ctx.fillStyle = pal.ink3;
  ctx.font = `500 ${compact ? 12 : 15}px ${FONT_MONO}`;
  let prevLabelRight = -999;
  for (const m of data.hmMonthLabels) {
    const tw = ctx.measureText(m.text).width;
    const mx = Math.min(x + m.week * (cell + gap), x + w - tw);
    if (mx > prevLabelRight + 8) {
      ctx.fillText(m.text, mx, monthY);
      prevLabelRight = mx + tw;
    }
  }

  const hmPalette = pal.hm[data.hmTheme] || pal.hm.default;
  const radius = Math.max(3, cell * 0.22);
  for (const c of data.hmCells) {
    const cx = x + c.week * (cell + gap);
    const cy = gridY + c.dow * (cell + gap);
    roundRect(ctx, cx, cy, cell, cell, radius);
    ctx.fillStyle = hmPalette[c.level] || hmPalette[0];
    ctx.fill();
  }

  const gridBottom = gridY + 7 * cell + 6 * gap;
  ctx.restore();
  return gridBottom;
}

function drawModelsSection(ctx, x, y, w, data, pal, showCost, { rowPitch = 74, compact = false, maxItems = 5, skipTopRule = false } = {}) {
  ctx.save();
  if (!skipTopRule) {
    drawHorizonRule(ctx, x, y, w, pal, false);
  }

  const headY = skipTopRule ? y : y + (compact ? 18 : 26);
  ctx.fillStyle = pal.ink3;
  ctx.font = `600 ${compact ? 13 : 16}px ${FONT_MONO}`;
  ctx.textBaseline = "top";
  const count = Math.min(maxItems, data.topModels.length);
  drawTrackedText(ctx, data.lang === "zh" ? `模型排行 · 前 ${count} 名` : `MODEL BREAKDOWN · TOP ${count}`, x, headY, compact ? 1.4 : 2.0, "left");

  if (!compact) {
    const fams = [
      ["Claude", pal.family.Claude[3]],
      ["GPT", pal.family.GPT[3]],
      ["Gemini", pal.family.Gemini[3]],
    ];
    ctx.font = `600 14.5px ${FONT_SANS}`;
    let rx = x + w;
    for (let i = fams.length - 1; i >= 0; i--) {
      const [lbl, col] = fams[i];
      const tw = ctx.measureText(lbl).width;
      rx -= tw;
      ctx.fillStyle = pal.ink3;
      ctx.fillText(lbl, rx, headY);
      rx -= 14;
      ctx.beginPath();
      ctx.arc(rx + 4, headY + 8, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      rx -= 18;
    }
  }

  const listY = headY + (compact ? 34 : 48);
  const models = data.topModels.slice(0, maxItems);
  const maxShare = Math.max(...models.map((m) => m.share), 0.01);

  models.forEach((m, idx) => {
    const ry = listY + idx * rowPitch;
    const famPal = pal.family[m.family] || pal.family.Other;
    const col = famPal[m.tier] || famPal[3];

    const pctStr = `${Math.round(m.share * 100)}%`;
    const mainRight = showCost ? `${m.tokensFmt}  ·  ${m.costFmt}` : m.tokensFmt;

    ctx.font = `600 ${compact ? 14 : 18}px ${FONT_MONO}`;
    const pctW = ctx.measureText(pctStr).width;
    ctx.font = `700 ${compact ? 16 : 21}px ${FONT_DISPLAY}`;
    const mainRW = ctx.measureText(mainRight).width;
    const rightBlockW = mainRW + pctW + 18;

    ctx.textBaseline = "top";
    ctx.textAlign = "right";
    ctx.fillStyle = pal.ink3;
    ctx.font = `600 ${compact ? 14 : 18}px ${FONT_MONO}`;
    ctx.fillText(pctStr, x + w, ry + (compact ? 2 : 4));

    ctx.fillStyle = pal.ink1;
    ctx.font = `700 ${compact ? 16 : 21}px ${FONT_DISPLAY}`;
    ctx.fillText(mainRight, x + w - pctW - 14, ry + 1);
    ctx.textAlign = "left";

    const dotR = compact ? 4.5 : 5.5;
    ctx.beginPath();
    ctx.arc(x + dotR, ry + (compact ? 10 : 13), dotR, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();

    const pillFont = compact ? 12 : 14;
    ctx.font = `600 ${pillFont}px ${FONT_SANS}`;
    const pillW = ctx.measureText(m.tierLabel).width + (compact ? 16 : 20);
    const maxNameW = Math.max(80, w - rightBlockW - pillW - 38);

    const nameFit = fitFont(ctx, m.display, maxNameW, {
      weight: 700,
      maxSize: compact ? 17 : 23,
      minSize: compact ? 14 : 17,
      family: FONT_SANS,
    });
    const nameX = x + dotR * 2 + 12;
    ctx.fillStyle = pal.ink1;
    ctx.font = `700 ${nameFit.size}px ${FONT_SANS}`;
    ctx.fillText(nameFit.text, nameX, ry);

    const px = nameX + nameFit.width + 10;
    const ph = compact ? 20 : 24;
    roundRect(ctx, px, ry + (compact ? 0 : 1), pillW, ph, ph / 2);
    ctx.fillStyle = pal.pillBg;
    ctx.fill();
    ctx.fillStyle = pal.ink2;
    ctx.font = `600 ${pillFont}px ${FONT_SANS}`;
    ctx.textBaseline = "middle";
    ctx.fillText(m.tierLabel, px + (compact ? 8 : 10), ry + (compact ? 0 : 1) + ph / 2 + 0.5);
    ctx.textBaseline = "top";

    const barY = ry + (compact ? 29 : 38);
    const barH = compact ? 6 : 8;
    roundRect(ctx, x, barY, w, barH, barH / 2);
    ctx.fillStyle = pal.trackBg;
    ctx.fill();
    const fillW = Math.max(barH, w * (m.share / maxShare));
    roundRect(ctx, x, barY, fillW, barH, barH / 2);
    ctx.fillStyle = col;
    ctx.fill();
  });

  ctx.restore();
  return listY + models.length * rowPitch;
}

function drawEffortDock(ctx, x, y, w, h, data, pal, lang, compact = false) {
  ctx.save();
  roundRect(ctx, x, y, w, h, compact ? 18 : 24);
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, pal.dockBg1);
  bg.addColorStop(1, pal.dockBg2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = pal.dockBorder;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const padX = compact ? 22 : 30;
  const padY = compact ? 16 : 24;
  const innerW = w - padX * 2;

  ctx.textBaseline = "top";
  ctx.fillStyle = pal.ink3;
  ctx.font = `600 ${compact ? 11.5 : 15}px ${FONT_MONO}`;
  const title = compact
    ? (lang === "zh" ? "思考强度" : "REASONING EFFORT")
    : (lang === "zh" ? "思考强度分布" : "REASONING EFFORT · 5-TIER SPECTRUM");
  drawTrackedText(ctx, title, x + padX, y + padY, compact ? 1.0 : 1.7, "left");

  ctx.fillStyle = pal.cyan;
  ctx.font = `700 ${compact ? 13 : 17}px ${FONT_SANS}`;
  ctx.textAlign = "right";
  const rightTxt = compact
    ? (lang === "zh" ? `思考占比 ${data.thinkingPctFmt}` : `Reasoning ${data.thinkingPctFmt}`)
    : (lang === "zh" ? `思考占输出 ${data.thinkingPctFmt}` : `Reasoning ${data.thinkingPctFmt} of out`);
  ctx.fillText(rightTxt, x + w - padX, y + padY - 1);
  ctx.textAlign = "left";

  const barY = y + padY + (compact ? 26 : 36);
  const barH = compact ? 10 : 13;
  ctx.save();
  roundRect(ctx, x + padX, barY, innerW, barH, barH / 2);
  ctx.clip();
  ctx.fillStyle = pal.trackBg;
  ctx.fillRect(x + padX, barY, innerW, barH);
  let curX = x + padX;
  for (const s of data.effortShares) {
    if (s.share <= 0) continue;
    const sw = Math.max(3, innerW * s.share);
    ctx.fillStyle = pal.effort[s.key] || pal.effort.unset;
    ctx.fillRect(curX, barY, sw, barH);
    curX += sw;
  }
  ctx.restore();

  const legY = barY + barH + (compact ? 14 : 20);
  const legSize = compact ? 13 : 17;
  ctx.font = `600 ${legSize}px ${FONT_SANS}`;
  let lx = x + padX;
  const maxRight = x + w - padX;
  for (const s of data.effortShares) {
    if (s.share < 0.005) continue;
    const txt = `${s.label} ${Math.round(s.share * 100)}%`;
    const itemW = 16 + ctx.measureText(txt).width;
    if (lx + itemW > maxRight) break;
    ctx.beginPath();
    ctx.arc(lx + 5, legY + legSize * 0.5, compact ? 4 : 5, 0, Math.PI * 2);
    ctx.fillStyle = pal.effort[s.key] || pal.effort.unset;
    ctx.fill();
    ctx.fillStyle = pal.ink2;
    ctx.fillText(txt, lx + 15, legY);
    lx += itemW + (compact ? 18 : 26);
  }
  ctx.restore();
}

function drawFooter(ctx, x, y, w, data, pal, handle, compact = false) {
  ctx.save();
  const sz = compact ? 13.5 : 17;
  ctx.textBaseline = "bottom";
  ctx.fillStyle = pal.ink2;
  ctx.font = `500 ${sz}px ${FONT_SANS}`;
  const leftTxt = data.machines.join("  ·  ");
  ctx.fillText(leftTxt, x, y, w * 0.47);

  ctx.fillStyle = pal.ink3;
  ctx.font = `500 ${compact ? 13 : 15.5}px ${FONT_MONO}`;
  ctx.textAlign = "right";
  const rightHandle = (handle || "tokenglass.dev").trim();
  ctx.fillText(`${rightHandle}  ·  ${data.generatedShort}`, x + w, y, w * 0.51);
  ctx.restore();
}

export async function renderSharePoster(canvas, data, opts) {
  const {
    theme = "dark",
    preset = "obsidian-cyan",
    layout = "story",
    showCost = true,
    backdrop = "ribbon",
    customArtImg = null,
    handle = "tokenglass.dev",
    brandName = "TokenGlass",
    lang = "en",
  } = opts;

  const pal = buildPalette(theme, preset);

  if (document.fonts && document.fonts.ready) {
    try { await document.fonts.ready; } catch (e) {}
  }

  const isZh = lang === "zh";
  const railCols = [
    {
      eyebrow: isZh ? "缓存命中率" : "CACHE HIT",
      eyebrowColor: pal.cyan,
      value: data.cacheRateFmt,
      sub: showCost
        ? (isZh ? `省 ${data.costSavedFmt}` : `Saved ${data.costSavedFmt}`)
        : (isZh ? `缓存读 ${data.cacheReadFmt}` : `Cached ${data.cacheReadFmt}`),
      subColor: showCost ? pal.gold : pal.ink2,
    },
    showCost
      ? {
          eyebrow: isZh ? "估算 API 费用" : "API VALUE",
          eyebrowColor: pal.mint,
          value: data.costTotalFmt,
          goldGradient: true,
          sub: isZh ? `日均 ${data.dailyAvgFmt}` : `Avg ${data.dailyAvgFmt}`,
          subColor: pal.ink2,
        }
      : {
          eyebrow: isZh ? "日均消耗" : "DAILY AVG",
          eyebrowColor: pal.mint,
          value: data.dailyAvgFmt,
          sub: isZh ? `思考占输出 ${data.thinkingPctFmt}` : `Reasoning ${data.thinkingPctFmt}`,
          subColor: pal.ink2,
        },
    {
      eyebrow: isZh ? "时间窗" : "TIME WINDOW",
      eyebrowColor: pal.gold,
      value: data.windowValue,
      valueColor: pal.cyan,
      highlightBoost: true,
      sub: data.shortRange || data.dateRange,
      subColor: pal.ink2,
    },
  ];

  const telemetry = isZh ? "AI 消耗概览" : "AI TELEMETRY";
  const kickerText = isZh
    ? `${data.windowTitle} AI 算力战报 · ${data.scopeLabel}`
    : `${data.windowTitle} AI TELEMETRY · ${data.scopeLabel}`;
  const sessCallText = isZh
    ? `${data.sessionsFmt} 会话  ·  ${data.callsFmt} 请求`
    : `${data.sessionsFmt} sessions  ·  ${data.callsFmt} requests`;

  if (layout === "story") {
    const W = 1080, H = 1920, M = 76, CW = W - M * 2;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    drawBackdrop(ctx, W, H, pal, 504, backdrop, customArtImg);
    drawMasthead(ctx, M, 68, CW, pal, brandName, `${telemetry} · ${data.windowValue}`, false);
    drawHorizonRule(ctx, M, 134, CW, pal, false);
    drawKicker(ctx, M, 178, kickerText, pal, 22, CW);

    const heroY = 232;
    const heroFit = fitFont(ctx, data.totalTokensFmt, CW - 180, { weight: 800, maxSize: 146, minSize: 88, family: FONT_DISPLAY });
    ctx.save();
    ctx.fillStyle = pal.ink1;
    ctx.font = `800 ${heroFit.size}px ${FONT_DISPLAY}`;
    ctx.textBaseline = "alphabetic";
    const heroBaseline = heroY + heroFit.size * 0.88;
    ctx.fillText(heroFit.text, M, heroBaseline);
    ctx.fillStyle = pal.cyan;
    ctx.font = `700 28px ${FONT_MONO}`;
    drawTrackedText(ctx, isZh ? "Token 量" : "TOKENS", M + heroFit.width + 18, heroBaseline - 6, 3.2, "left");
    ctx.restore();

    const subRowY = 414;
    ctx.save();
    ctx.fillStyle = pal.ink2;
    ctx.textBaseline = "middle";
    const metaTxt = `${data.dateRange}   ·   ${sessCallText}`;
    const metaFit = fitFont(ctx, metaTxt, CW - 210, { weight: 500, maxSize: 21, minSize: 16, family: FONT_SANS });
    ctx.font = `500 ${metaFit.size}px ${FONT_SANS}`;
    ctx.fillText(metaFit.text, M, subRowY + 18);
    ctx.restore();
    drawSparkline(ctx, M + CW - 186, subRowY, 186, 38, data.sparkline, pal);

    drawThreeColRail(ctx, M, 496, CW, 158, railCols, pal, false);
    const hmEnd = drawHeatmapSection(ctx, M, 694, CW, data, pal, lang, false);
    const modStart = Math.max(1086, hmEnd + 42);
    const modEnd = drawModelsSection(ctx, M, modStart, CW, data, pal, showCost, { rowPitch: 76, compact: false, maxItems: 5 });
    const dockY = Math.max(1610, modEnd + 24);
    drawEffortDock(ctx, M, dockY, CW, 148, data, pal, lang, false);
    drawFooter(ctx, M, H - 64, CW, data, pal, handle, false);
  } else if (layout === "portrait") {
    const W = 1080, H = 1440, M = 68, CW = W - M * 2;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    drawBackdrop(ctx, W, H, pal, 388, backdrop, customArtImg);
    drawMasthead(ctx, M, 50, CW, pal, brandName, `${telemetry} · ${data.windowValue}`, false);
    drawHorizonRule(ctx, M, 108, CW, pal, false);
    drawKicker(ctx, M, 138, kickerText, pal, 20, CW);

    const heroFit = fitFont(ctx, data.totalTokensFmt, CW - 160, { weight: 800, maxSize: 116, minSize: 76, family: FONT_DISPLAY });
    ctx.save();
    ctx.fillStyle = pal.ink1;
    ctx.font = `800 ${heroFit.size}px ${FONT_DISPLAY}`;
    ctx.textBaseline = "alphabetic";
    const heroBaseline = 180 + heroFit.size * 0.88;
    ctx.fillText(heroFit.text, M, heroBaseline);
    ctx.fillStyle = pal.cyan;
    ctx.font = `700 24px ${FONT_MONO}`;
    drawTrackedText(ctx, isZh ? "Token 量" : "TOKENS", M + heroFit.width + 16, heroBaseline - 5, 2.8, "left");
    ctx.restore();

    const subRowY = 312;
    ctx.save();
    ctx.fillStyle = pal.ink2;
    ctx.textBaseline = "middle";
    const metaTxt = `${data.dateRange}  ·  ${sessCallText}`;
    const metaFit = fitFont(ctx, metaTxt, CW - 196, { weight: 500, maxSize: 19, minSize: 15, family: FONT_SANS });
    ctx.font = `500 ${metaFit.size}px ${FONT_SANS}`;
    ctx.fillText(metaFit.text, M, subRowY + 16);
    ctx.restore();
    drawSparkline(ctx, M + CW - 172, subRowY, 172, 32, data.sparkline, pal);

    drawThreeColRail(ctx, M, 372, CW, 134, railCols, pal, true);
    const hmEnd = drawHeatmapSection(ctx, M, 530, CW, data, pal, lang, false);
    const modStart = Math.max(888, hmEnd + 28);
    drawModelsSection(ctx, M, modStart, CW, data, pal, showCost, { rowPitch: 62, compact: false, maxItems: 4 });
    drawEffortDock(ctx, M, 1226, CW, 132, data, pal, lang, true);
    drawFooter(ctx, M, H - 36, CW, data, pal, handle, false);
  } else {
    const W = 1280, H = 800, M = 54, CW = W - M * 2;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    drawBackdrop(ctx, W, H, pal, 290, backdrop, customArtImg);
    drawMasthead(ctx, M, 38, CW, pal, brandName, `${telemetry} · ${data.dateRange}`, true);
    drawHorizonRule(ctx, M, 84, CW, pal, false);

    const leftW = 656, gutter = 44, rightX = M + leftW + gutter, rightW = CW - leftW - gutter;
    ctx.fillStyle = pal.line;
    ctx.fillRect(M + leftW + gutter / 2, 108, 1, H - 180);

    drawKicker(ctx, M, 108, kickerText, pal, 16.5, leftW);
    const heroFit = fitFont(ctx, data.totalTokensFmt, leftW - 140, { weight: 800, maxSize: 90, minSize: 64, family: FONT_DISPLAY });
    ctx.save();
    ctx.fillStyle = pal.ink1;
    ctx.font = `800 ${heroFit.size}px ${FONT_DISPLAY}`;
    ctx.textBaseline = "alphabetic";
    const heroBase = 138 + heroFit.size * 0.88;
    ctx.fillText(heroFit.text, M, heroBase);
    ctx.fillStyle = pal.cyan;
    ctx.font = `700 20px ${FONT_MONO}`;
    drawTrackedText(ctx, isZh ? "Token 量" : "TOKENS", M + heroFit.width + 14, heroBase - 4, 2.4, "left");
    ctx.restore();

    drawSparkline(ctx, M + leftW - 156, 232, 156, 30, data.sparkline, pal);
    ctx.save();
    ctx.fillStyle = pal.ink2;
    ctx.font = `500 15.5px ${FONT_SANS}`;
    ctx.textBaseline = "middle";
    ctx.fillText(sessCallText, M, 248);
    ctx.restore();

    drawThreeColRail(ctx, M, 286, leftW, 112, railCols, pal, true);
    drawHeatmapSection(ctx, M, 420, leftW, data, pal, lang, true);
    drawModelsSection(ctx, rightX, 110, rightW, data, pal, showCost, { rowPitch: 80, compact: true, maxItems: 5, skipTopRule: true });
    drawEffortDock(ctx, rightX, 596, rightW, 124, data, pal, lang, true);
    drawHorizonRule(ctx, M, H - 56, CW, pal, false);
    drawFooter(ctx, M, H - 24, CW, data, pal, handle, true);
  }
}
