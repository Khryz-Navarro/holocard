import * as THREE from 'three';
import cardBackUrl from './assets/card-back.jpg';
import { TYPE_THEMES, ILLUSTRATORS, ICONIC_POKEMON, HOLO_NAMES, FALLBACK_EVO_CHAINS } from './data.js';

// Three.js card engine, ported from the original index.html.
// React owns the UI; the engine owns the scene and calls back with state snapshots.
// Pokémon of the Day: same pick for everyone on a given local date.
// Stepping by 389 (coprime with 1025) visits all 1025 Pokémon before any repeats.
export function dailyPokemonId(date = new Date()) {
  const dayNumber = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  return (dayNumber * 389) % 1025 + 1;
}

export function createEngine(container, { onChange, onToast, onEditorSync }) {
  /* =========================================================================
     2. APPLICATION STATE
     ========================================================================= */
  const state = {
    currentPokemon: ICONIC_POKEMON[0],
    originalPokemon: null,
    evolutionChain: [],
    currentArtworkImg: null,
    cardEra: 'modern', // 'modern' (Silver) or 'classic' (Yellow)
    holoStyle: 0,
    isShiny: false,
    showPsaSlab: false,
    popOut3D: true,
    popOutDepth: 0.21,
    foilIntensity: 1.0,
    autoSpin: false,
    spinSpeed: 1.0,
    cursorTilt: true,
    floatBob: true,
    showParticles: true,
    artParallax: true,
    popOutHolo: true,
    isFlipped: false,
    // Interaction state
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    rotY: 0,
    rotX: 0,
    targetRotY: 0,
    targetRotX: 0,
    hoverX: 0,
    hoverY: 0,
    cameraZ: 5.4,
    targetCameraZ: 5.4,
    cache: new Map()
  };

  /* =========================================================================
     3. THREE.JS SCENE SETUP
     ========================================================================= */
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, state.cameraZ);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
  keyLight.position.set(4, 6, 7);
  scene.add(keyLight);

  const rimLight1 = new THREE.PointLight(0xff6b2b, 3.0, 18);
  rimLight1.position.set(-4, 2.5, 3);
  scene.add(rimLight1);

  const rimLight2 = new THREE.PointLight(0x38bdf8, 2.2, 18);
  rimLight2.position.set(4, -2.5, 2.5);
  scene.add(rimLight2);

  /* =========================================================================
     4. PROCEDURAL HIGH-RES CARD CANVASES (FRONT, MASK, ETCH, BACK)
     ========================================================================= */
  const CARD_W = 1024;
  const CARD_H = 1428;

  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = CARD_W;
  frontCanvas.height = CARD_H;
  const frontCtx = frontCanvas.getContext('2d');

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = CARD_W;
  maskCanvas.height = CARD_H;
  const maskCtx = maskCanvas.getContext('2d');

  const etchCanvas = document.createElement('canvas');
  etchCanvas.width = 512;
  etchCanvas.height = 714;
  const etchCtx = etchCanvas.getContext('2d');

  const backCanvas = document.createElement('canvas');
  backCanvas.width = CARD_W;
  backCanvas.height = CARD_H;
  const backCtx = backCanvas.getContext('2d');

  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const maskTexture = new THREE.CanvasTexture(maskCanvas);

  // Art-window parallax: scenery drawn oversized into its own texture, then sampled
  // in the shader with a view-dependent offset so it appears recessed behind the card surface.
  const ART_BG_MARGIN = 0.12;   // extra scenery on each side, as a fraction of the window
  const ART_BG_DEPTH = 0.32;    // how far behind the card surface the scenery sits (world units)
  const artBgCanvas = document.createElement('canvas');
  const artBgCtx = artBgCanvas.getContext('2d');
  let artBgTexture = new THREE.CanvasTexture(artBgCanvas);
  artBgTexture.colorSpace = THREE.SRGBColorSpace;
  const artRect = new THREE.Vector4(0, 0, 0, 0);   // uv min.xy, max.xy of the art window
  const artDepth = new THREE.Vector2(0, 0);        // depth in window-local units (x, y)
  maskTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const etchTexture = new THREE.CanvasTexture(etchCanvas);
  etchTexture.wrapS = THREE.RepeatWrapping;
  etchTexture.wrapT = THREE.RepeatWrapping;

  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // PSA Slab Label Canvases (Front & Back)
  const psaFrontCanvas = document.createElement('canvas');
  psaFrontCanvas.width = 900;
  psaFrontCanvas.height = 240;
  const psaFrontCtx = psaFrontCanvas.getContext('2d');
  const psaFrontTex = new THREE.CanvasTexture(psaFrontCanvas);
  psaFrontTex.colorSpace = THREE.SRGBColorSpace;
  psaFrontTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const psaBackCanvas = document.createElement('canvas');
  psaBackCanvas.width = 900;
  psaBackCanvas.height = 240;
  const psaBackCtx = psaBackCanvas.getContext('2d');
  const psaBackTex = new THREE.CanvasTexture(psaBackCanvas);
  psaBackTex.colorSpace = THREE.SRGBColorSpace;
  psaBackTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // 3D Pop-Out Pokémon & Cast Shadow Canvases
  const popOutCanvas = document.createElement('canvas');
  popOutCanvas.width = 768;
  popOutCanvas.height = 768;
  const popOutCtx = popOutCanvas.getContext('2d');
  const popOutTex = new THREE.CanvasTexture(popOutCanvas);
  popOutTex.colorSpace = THREE.SRGBColorSpace;
  popOutTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const popOutShadowCanvas = document.createElement('canvas');
  popOutShadowCanvas.width = 512;
  popOutShadowCanvas.height = 512;
  const popOutShadowCtx = popOutShadowCanvas.getContext('2d');
  const popOutShadowTex = new THREE.CanvasTexture(popOutShadowCanvas);
  popOutShadowTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  // Helper: Rounded Rectangle Path
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // Helper: Wrap Text
  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
    if (!text) return;
    const words = text.split(' ');
    let line = '';
    let lineCount = 0;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        lineCount++;
        if (lineCount >= maxLines) {
          ctx.fillText(line.trim() + '…', x, y);
          return;
        }
        ctx.fillText(line.trim(), x, y);
        line = words[n] + ' ';
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, y);
  }

  // Helper: Convert decimetres to Feet/Inches (e.g. 5'07") and hectograms to lbs
  function formatHeightImperial(dm) {
    const totalInches = Math.round((dm || 10) * 3.93701);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    return `${feet}'${String(inches).padStart(2, '0')}"`;
  }

  function formatWeightLbs(hg) {
    const lbs = ((hg || 100) * 0.220462).toFixed(1);
    return `${lbs} lbs.`;
  }

  // Generate Procedural Etched Fingerprint-Ridge Micro-Texture (512x714)
  function generateEtchTexture() {
    const ctx = etchCtx;
    const w = etchCanvas.width;
    const h = etchCanvas.height;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // Concentric undulating ridges mimicking Full Art / Rainbow / Gold TCG texture
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    const cx = w * 0.5;
    const cy = h * 0.42;
    for (let r = 10; r < Math.max(w, h) * 1.1; r += 6) {
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.08) {
        const wave = Math.sin(a * 6 + r * 0.04) * 5 + Math.cos(a * 3 - r * 0.02) * 3;
        const x = cx + Math.cos(a) * (r + wave);
        const y = cy + Math.sin(a) * (r + wave);
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    etchTexture.needsUpdate = true;
  }

  // Draw Glossy Vector-Drawn TCG Energy Type Orb
  function drawEnergyOrb(ctx, x, y, r, type) {
    const theme = TYPE_THEMES[type] || TYPE_THEMES.normal;
    const tcgType = theme.tcgType || 'normal';

    ctx.save();
    ctx.translate(x, y);

    // Outer glossy sphere
    const orbGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.28, theme.orbBg);
    orbGrad.addColorStop(1, theme.secondary);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = orbGrad;
    ctx.fill();

    ctx.lineWidth = Math.max(1.5, r * 0.1);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.stroke();

    // Inner crisp dark vector symbol
    ctx.fillStyle = tcgType === 'dark' ? '#f8fafc' : '#0f172a';
    ctx.beginPath();
    if (tcgType === 'fire') {
      ctx.moveTo(0, -r * 0.65);
      ctx.bezierCurveTo(r * 0.55, -r * 0.15, r * 0.55, r * 0.5, 0, r * 0.62);
      ctx.bezierCurveTo(-r * 0.55, r * 0.5, -r * 0.55, -r * 0.15, 0, -r * 0.65);
      ctx.fill();
    } else if (tcgType === 'water') {
      ctx.moveTo(0, -r * 0.64);
      ctx.quadraticCurveTo(r * 0.55, r * 0.1, 0, r * 0.62);
      ctx.quadraticCurveTo(-r * 0.55, r * 0.1, 0, -r * 0.64);
      ctx.fill();
    } else if (tcgType === 'electric') {
      ctx.moveTo(r * 0.15, -r * 0.65);
      ctx.lineTo(-r * 0.38, r * 0.05);
      ctx.lineTo(0, r * 0.05);
      ctx.lineTo(-r * 0.18, r * 0.65);
      ctx.lineTo(r * 0.38, -r * 0.08);
      ctx.lineTo(0.02 * r, -r * 0.08);
      ctx.closePath();
      ctx.fill();
    } else if (tcgType === 'grass') {
      ctx.moveTo(0, -r * 0.62);
      ctx.bezierCurveTo(r * 0.62, -r * 0.25, r * 0.5, r * 0.5, 0, r * 0.58);
      ctx.bezierCurveTo(-r * 0.5, r * 0.5, -r * 0.62, -r * 0.25, 0, -r * 0.62);
      ctx.fill();
    } else if (tcgType === 'psychic') {
      ctx.ellipse(0, 0, r * 0.62, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.orbBg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (tcgType === 'dark') {
      ctx.arc(0, 0, r * 0.52, 0.35 * Math.PI, 1.65 * Math.PI, false);
      ctx.arc(r * 0.22, 0, r * 0.42, 1.55 * Math.PI, 0.45 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
    } else if (tcgType === 'fighting') {
      ctx.arc(0, r * 0.08, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Starburst (Colorless / Dragon / Steel)
      const spikes = 6;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? r * 0.62 : r * 0.26;
        const ang = (i * Math.PI) / spikes - Math.PI / 2;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // Draw Scenic Type-Themed Illustration Backdrop inside Art Window
  function drawScenicArtBackground(ctx, x, y, w, h, type) {
    const theme = TYPE_THEMES[type] || TYPE_THEMES.normal;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Atmospheric sky-to-horizon gradient
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, theme.secondary);
    bg.addColorStop(0.5, theme.primary);
    bg.addColorStop(1, '#090d1a');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    // Luminous radial aura behind the Pokémon
    const aura = ctx.createRadialGradient(x + w * 0.5, y + h * 0.46, 30, x + w * 0.5, y + h * 0.46, w * 0.62);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    aura.addColorStop(0.38, 'rgba(255, 255, 255, 0.18)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(x, y, w, h);

    // Subtle dynamic starburst speed rays
    ctx.save();
    ctx.translate(x + w * 0.5, y + h * 0.46);
    for (let i = 0; i < 18; i++) {
      ctx.rotate((Math.PI * 2) / 18);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -w * 0.8);
      ctx.lineTo(22, -w * 0.8);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.fill();
    }
    ctx.restore();

    // Ground horizon / floating bokeh particles
    const ground = ctx.createLinearGradient(x, y + h * 0.72, x, y + h);
    ground.addColorStop(0, 'rgba(0, 0, 0, 0)');
    ground.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
    ctx.fillStyle = ground;
    ctx.fillRect(x, y + h * 0.72, w, h * 0.28);

    for (let i = 0; i < 28; i++) {
      const bx = x + ((i * 137) % w);
      const by = y + ((i * 89) % h);
      const br = 4 + (i % 5) * 3;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fill();
    }

    ctx.restore();
  }

  // Draw Authentic Real-World International Pokémon TCG Card Back (1024x1428)
  function drawCardBack() {
    const ctx = backCtx;
    const w = CARD_W, h = CARD_H;
    const cx = w / 2, cy = h / 2;

    // 1. Classic Deep Royal / Cobalt Blue Outer Border (#062290 to #0a2ea8)
    const borderGrad = ctx.createLinearGradient(0, 0, w, h);
    borderGrad.addColorStop(0, '#0a2ea8');
    borderGrad.addColorStop(0.5, '#072496');
    borderGrad.addColorStop(1, '#062290');
    ctx.fillStyle = borderGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Inner Deep Navy-to-Midnight-Blue Background
    const margin = 52;
    ctx.save();
    roundRectPath(ctx, margin, margin, w - margin * 2, h - margin * 2, 18);
    ctx.clip();

    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 760);
    bgGrad.addColorStop(0, '#2a7fff');
    bgGrad.addColorStop(0.24, '#0c39b5');
    bgGrad.addColorStop(0.62, '#061d6e');
    bgGrad.addColorStop(1, '#030c3b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(margin, margin, w - margin * 2, h - margin * 2);

    // Luminous cyan-blue core glow behind Pokéball
    const coreGlow = ctx.createRadialGradient(cx, cy, 60, cx, cy, 380);
    coreGlow.addColorStop(0, 'rgba(186, 235, 255, 0.92)');
    coreGlow.addColorStop(0.45, 'rgba(56, 152, 255, 0.42)');
    coreGlow.addColorStop(1, 'rgba(10, 42, 143, 0)');
    ctx.fillStyle = coreGlow;
    ctx.fillRect(margin, margin, w - margin * 2, h - margin * 2);

    // 3. Sweeping Painterly Energy Swirl Vortex (S-curve cyclone ribbons)
    ctx.save();
    ctx.translate(cx, cy);

    // Outer wispy cyan-blue energy arcs
    for (let i = 0; i < 16; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 8 + 0.15);
      ctx.beginPath();
      ctx.moveTo(110, 0);
      ctx.bezierCurveTo(220, -180, 410, -120, 470, 140);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(147, 210, 255, 0.18)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 26 + (i % 4) * 10;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Dramatic primary white & icy-blue S-curve cyclone sweeping upward-left & downward-right
    function drawVortexArm(flipSign) {
      ctx.save();
      ctx.scale(flipSign, flipSign);

      // Soft glowing trail
      ctx.beginPath();
      ctx.moveTo(-40, -180);
      ctx.bezierCurveTo(-290, -190, -390, 40, -240, 250);
      ctx.bezierCurveTo(-130, 390, 120, 460, 270, 620);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.lineWidth = 96;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Crisp bright white energy ribbon
      ctx.beginPath();
      ctx.moveTo(-25, -175);
      ctx.bezierCurveTo(-265, -175, -355, 35, -210, 230);
      ctx.bezierCurveTo(-105, 360, 110, 430, 235, 595);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 44;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Secondary sharp highlight streak
      ctx.beginPath();
      ctx.moveTo(-90, -125);
      ctx.bezierCurveTo(-250, -80, -310, 85, -175, 235);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.restore();
    }

    drawVortexArm(1);
    drawVortexArm(-1);

    // Soft radial mist around the Pokéball
    const mist = ctx.createRadialGradient(0, 0, 155, 0, 0, 310);
    mist.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    mist.addColorStop(0.5, 'rgba(186, 230, 253, 0.3)');
    mist.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(0, 0, 310, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end vortex translate

    // 4. Centerpiece 3D Pokéball (Tilted Perspective: Button Upper-Left ~10:30-11 o'clock)
    const r = 198;
    ctx.save();
    ctx.translate(cx, cy);

    // Soft drop shadow behind sphere
    ctx.shadowColor = 'rgba(2, 10, 45, 0.65)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 14;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Clip to Pokéball sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    // Lower Hemisphere: Pearl white to cool light-silver
    const whiteGrad = ctx.createRadialGradient(-r * 0.25, r * 0.15, 20, 0, 0, r * 1.15);
    whiteGrad.addColorStop(0, '#ffffff');
    whiteGrad.addColorStop(0.55, '#eef2f6');
    whiteGrad.addColorStop(0.85, '#b8c2d1');
    whiteGrad.addColorStop(1, '#7c8899');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    // Upper Hemisphere: Rich glossy crimson-red with curved upward equator
    ctx.beginPath();
    ctx.moveTo(-r - 10, -28);
    ctx.quadraticCurveTo(-20, -76, r + 10, -14);
    ctx.lineTo(r + 10, -r - 10);
    ctx.lineTo(-r - 10, -r - 10);
    ctx.closePath();

    const redGrad = ctx.createRadialGradient(r * 0.18, -r * 0.48, 16, 0, -r * 0.2, r * 1.1);
    redGrad.addColorStop(0, '#ff4d42');
    redGrad.addColorStop(0.32, '#ff2a1f');
    redGrad.addColorStop(0.78, '#c70a0a');
    redGrad.addColorStop(1, '#7f0000');
    ctx.fillStyle = redGrad;
    ctx.fill();

    // Crisp white curved specular highlight on upper-right/top dome
    ctx.save();
    ctx.translate(r * 0.22, -r * 0.56);
    ctx.rotate(0.28);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.34, r * 0.14, 0, 0, Math.PI * 2);
    const specGrad = ctx.createLinearGradient(0, -28, 0, 28);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    ctx.fillStyle = specGrad;
    ctx.fill();
    ctx.restore();

    // Thick crisp black curved equator band
    ctx.beginPath();
    ctx.moveTo(-r - 8, -22);
    ctx.quadraticCurveTo(-20, -72, r + 8, -8);
    ctx.lineWidth = 26;
    ctx.strokeStyle = '#09090b';
    ctx.stroke();

    // Thin metallic highlight along equator edge
    ctx.beginPath();
    ctx.moveTo(-r - 8, -10);
    ctx.quadraticCurveTo(-20, -60, r + 8, 4);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.stroke();

    // Center Button positioned upper-left (~10:30-11 o'clock on the sphere)
    const btnX = -46;
    const btnY = -44;

    // Outer bold black ring
    ctx.beginPath();
    ctx.ellipse(btnX, btnY, 58, 55, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#09090b';
    ctx.fill();

    // Inner pale icy-blue/white glossy button
    const btnGrad = ctx.createRadialGradient(btnX - 10, btnY - 12, 4, btnX, btnY, 40);
    btnGrad.addColorStop(0, '#ffffff');
    btnGrad.addColorStop(0.6, '#dbeafe');
    btnGrad.addColorStop(1, '#93c5fd');
    ctx.beginPath();
    ctx.ellipse(btnX, btnY, 37, 35, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = btnGrad;
    ctx.fill();

    // Subtle inner button ring & highlight
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#60a5fa';
    ctx.beginPath();
    ctx.ellipse(btnX, btnY, 24, 22, -0.25, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore(); // end sphere clip

    // Clean outer sphere rim stroke
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.stroke();
    ctx.restore(); // end Pokéball translate

    // 5. Arched "Pokémon™" Logos (Top upright & Bottom rotated 180°)
    function drawArchedPokemonLogo(isBottom) {
      ctx.save();
      ctx.translate(cx, cy);
      if (isBottom) ctx.rotate(Math.PI);

      const letters = ['P', 'o', 'k', 'é', 'm', 'o', 'n'];
      const archRadius = 860;
      const baseY = -435;
      const angles = [-0.275, -0.175, -0.082, 0.008, 0.105, 0.205, 0.295];
      const scales = [1.14, 0.96, 1.0, 0.98, 1.02, 0.96, 1.05];

      // Pass 1: Deep Navy 3D Extruded Drop Shadow
      letters.forEach((ch, idx) => {
        const a = angles[idx];
        const lx = Math.sin(a) * archRadius;
        const ly = baseY + (archRadius - Math.cos(a) * archRadius);
        ctx.save();
        ctx.translate(lx + 10, ly + 14);
        ctx.rotate(a * 0.85);
        ctx.scale(scales[idx], scales[idx]);
        ctx.font = '900 132px Inter, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 28;
        ctx.strokeStyle = '#061442';
        ctx.strokeText(ch, 0, 0);
        ctx.fillStyle = '#061442';
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      });

      // Pass 2: Thick Dark Royal-Blue Outer Stroke (#143892)
      letters.forEach((ch, idx) => {
        const a = angles[idx];
        const lx = Math.sin(a) * archRadius;
        const ly = baseY + (archRadius - Math.cos(a) * archRadius);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(a * 0.85);
        ctx.scale(scales[idx], scales[idx]);
        ctx.font = '900 132px Inter, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 28;
        ctx.strokeStyle = '#143892';
        ctx.strokeText(ch, 0, 0);
        ctx.restore();
      });

      // Pass 3: Vibrant Golden-Yellow Fill (#ffd700 to #ffbe00)
      letters.forEach((ch, idx) => {
        const a = angles[idx];
        const lx = Math.sin(a) * archRadius;
        const ly = baseY + (archRadius - Math.cos(a) * archRadius);
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(a * 0.85);
        ctx.scale(scales[idx], scales[idx]);
        ctx.font = '900 132px Inter, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const g = ctx.createLinearGradient(0, -60, 0, 60);
        g.addColorStop(0, '#fff04d');
        g.addColorStop(0.48, '#ffd700');
        g.addColorStop(1, '#f5a800');
        ctx.fillStyle = g;
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      });

      // Crisp White "TM" at lower-right of logo
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('TM', 318, baseY + 105);

      ctx.restore();
    }

    drawArchedPokemonLogo(false);
    drawArchedPokemonLogo(true);

    ctx.restore(); // end inner clip

    // 6. Subtle Cardstock Paper Micro-Grain across entire back
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let i = 0; i < 1800; i++) {
      const gx = (i * 197) % w;
      const gy = (i * 313) % h;
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();

    backTexture.needsUpdate = true;
  }

  // Draw Authentic PSA Slab Labels (Front: Red-bordered GEM MT 10, Back: Black header + Silver PSA Shield + QR + Barcode)
  function drawPsaLabels(pokemon) {
    // --- FRONT PSA LABEL ---
    const fCtx = psaFrontCtx;
    const fw = psaFrontCanvas.width, fh = psaFrontCanvas.height;
    fCtx.fillStyle = '#ffffff';
    fCtx.fillRect(0, 0, fw, fh);

    // Classic PSA Red Outer Frame
    fCtx.lineWidth = 14;
    fCtx.strokeStyle = '#c8102e';
    fCtx.strokeRect(10, 10, fw - 20, fh - 20);

    // Subtle inner red hairline
    fCtx.lineWidth = 2;
    fCtx.strokeStyle = '#c8102e';
    fCtx.strokeRect(24, 24, fw - 48, fh - 48);

    const eraSet = state.cardEra === 'classic' ? '1999 POKEMON GAME' : '2025 POKEMON SV151';
    fCtx.fillStyle = '#111827';
    fCtx.font = '800 28px Inter, monospace';
    fCtx.textAlign = 'left';
    fCtx.fillText(eraSet, 44, 68);
    fCtx.font = '900 36px Inter, monospace';
    fCtx.fillText(`${pokemon.name.toUpperCase()}${state.isShiny ? ' - SHINY' : ''} #${String(pokemon.id).padStart(3, '0')}`, 44, 114);
    fCtx.font = '700 24px Inter, monospace';
    fCtx.fillStyle = '#374151';
    fCtx.fillText(HOLO_NAMES[state.holoStyle].toUpperCase(), 44, 152);

    // Right side: GEM MT 10
    fCtx.textAlign = 'right';
    fCtx.fillStyle = '#111827';
    fCtx.font = '900 32px Inter, monospace';
    fCtx.fillText('GEM MT', fw - 44, 80);
    fCtx.font = '900 66px Inter, monospace';
    fCtx.fillText('10', fw - 44, 148);

    // Bottom barcode + cert #
    fCtx.fillStyle = '#111827';
    for (let x = 44; x < 340; x += 7) {
      const bw = (x * 13) % 5 === 0 ? 4 : 2;
      fCtx.fillRect(x, 174, bw, 36);
    }
    fCtx.font = '700 26px Inter, monospace';
    fCtx.textAlign = 'right';
    fCtx.fillText('74009338', fw - 44, 202);
    psaFrontTex.needsUpdate = true;

    // --- BACK PSA LABEL (Matching User Reference Image) ---
    const bCtx = psaBackCtx;
    const bw = psaBackCanvas.width, bh = psaBackCanvas.height;

    // Top Black Header Bar
    bCtx.fillStyle = '#050608';
    bCtx.fillRect(0, 0, bw, 178);

    // Bottom White Strip
    bCtx.fillStyle = '#f8fafc';
    bCtx.fillRect(0, 178, bw, bh - 178);

    // Center Metallic Silver Shield with Blue-and-Red "PSA" Logo
    const sx = bw / 2;
    bCtx.save();
    const shieldGrad = bCtx.createLinearGradient(sx - 90, 0, sx + 90, 150);
    shieldGrad.addColorStop(0, '#f8fafc');
    shieldGrad.addColorStop(0.5, '#cbd5e1');
    shieldGrad.addColorStop(1, '#94a3b8');
    bCtx.beginPath();
    bCtx.moveTo(sx - 86, 0);
    bCtx.lineTo(sx + 86, 0);
    bCtx.lineTo(sx + 86, 118);
    bCtx.lineTo(sx, 148);
    bCtx.lineTo(sx - 86, 118);
    bCtx.closePath();
    bCtx.fillStyle = shieldGrad;
    bCtx.fill();

    // PSA Text (Blue P, Red S, Blue A)
    bCtx.font = 'italic 900 62px Inter, sans-serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    bCtx.fillStyle = '#1d4ed8';
    bCtx.fillText('P', sx - 44, 72);
    bCtx.fillStyle = '#dc2626';
    bCtx.fillText('S', sx, 72);
    bCtx.fillStyle = '#1d4ed8';
    bCtx.fillText('A', sx + 46, 72);
    bCtx.restore();

    // Procedural Crisp QR Code on the Right
    const qrSize = 136;
    const qrX = bw - 190;
    const qrY = 20;
    roundRectPath(bCtx, qrX, qrY, qrSize, qrSize, 12);
    bCtx.fillStyle = '#ffffff';
    bCtx.fill();

    const cells = 11;
    const cellPx = (qrSize - 24) / cells;
    bCtx.fillStyle = '#09090b';
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const isFinder =
          (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);
        const pseudo = ((r * 17 + c * 31 + 7) % 3) === 0;
        if (isFinder || pseudo) {
          bCtx.fillRect(qrX + 12 + c * cellPx, qrY + 12 + r * cellPx, cellPx - 1, cellPx - 1);
        }
      }
    }

    // Bottom Strip: Black Barcode on Left + Cert Number "74009338" on Right
    bCtx.fillStyle = '#09090b';
    for (let x = 52; x < 310; x += 8) {
      const barW = (x * 11) % 3 === 0 ? 5 : 2;
      bCtx.fillRect(x, 188, barW, 40);
    }
    bCtx.fillStyle = '#111827';
    bCtx.font = '600 34px Inter, monospace';
    bCtx.textAlign = 'right';
    bCtx.fillText('74009338', bw - 56, 220);

    psaBackTex.needsUpdate = true;
  }

  // Draw High-Res 1024x1428 Real-World TCG Front Card & Matching Holo Mask
  function renderCardTextures(pokemon, artworkImg) {
    const theme = TYPE_THEMES[pokemon.type] || TYPE_THEMES.normal;
    const isClassic = state.cardEra === 'classic';
    const ctx = frontCtx;
    const mCtx = maskCtx;
    const w = CARD_W, h = CARD_H;

    const textColor = theme.isDarkBody ? '#f8fafc' : '#111827';
    const subTextColor = theme.isDarkBody ? '#cbd5e1' : '#334155';

    ctx.clearRect(0, 0, w, h);
    mCtx.fillStyle = '#000000';
    mCtx.fillRect(0, 0, w, h);

    /* --- 1. OUTER CARD BORDER (MODERN SILVER vs CLASSIC YELLOW) --- */
    const borderW = isClassic ? 46 : 38;
    if (isClassic) {
      const yGrad = ctx.createLinearGradient(0, 0, w, h);
      yGrad.addColorStop(0, '#f7d849');
      yGrad.addColorStop(0.5, '#eab308');
      yGrad.addColorStop(1, '#f5cc38');
      ctx.fillStyle = yGrad;
    } else {
      const sGrad = ctx.createLinearGradient(0, 0, w, h);
      sGrad.addColorStop(0, '#e2e8f0');
      sGrad.addColorStop(0.25, '#94a3b8');
      sGrad.addColorStop(0.5, '#f8fafc');
      sGrad.addColorStop(0.75, '#94a3b8');
      sGrad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = sGrad;
    }
    ctx.fillRect(0, 0, w, h);

    // Mask: Green channel = border & metallic frames
    mCtx.fillStyle = 'rgb(0, 235, 30)';
    mCtx.fillRect(0, 0, w, h);

    /* --- 2. INNER TYPE-TEXTURED CARD BODY --- */
    const bodyGrad = ctx.createLinearGradient(0, borderW, 0, h - borderW);
    bodyGrad.addColorStop(0, theme.bodyTop);
    bodyGrad.addColorStop(0.5, theme.bodyMid);
    bodyGrad.addColorStop(1, theme.bodyBot);
    roundRectPath(ctx, borderW, borderW, w - borderW * 2, h - borderW * 2, 22);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Subtle authentic halftone / parchment texture overlay on body
    ctx.save();
    roundRectPath(ctx, borderW, borderW, w - borderW * 2, h - borderW * 2, 22);
    ctx.clip();
    const bodySheen = ctx.createRadialGradient(w * 0.35, h * 0.25, 60, w * 0.5, h * 0.5, 900);
    bodySheen.addColorStop(0, 'rgba(255,255,255,0.22)');
    bodySheen.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = bodySheen;
    ctx.fillRect(borderW, borderW, w - borderW * 2, h - borderW * 2);

    // Subtle diagonal texture lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h * 0.5, h);
      ctx.stroke();
    }
    ctx.restore();

    // Mask: Body = Blue channel (245) for Reverse Holo & Full Art Etched
    roundRectPath(mCtx, borderW, borderW, w - borderW * 2, h - borderW * 2, 22);
    mCtx.fillStyle = 'rgb(0, 40, 245)';
    mCtx.fill();

    /* --- 3. TOP HEADER: STAGE BADGE, NAME, HP & ENERGY ORB --- */
    const stageText = pokemon.stage || 'BASIC';
    let artY, artH;

    if (!isClassic) {
      // MODERN TCG LAYOUT (Scarlet & Violet): Single horizontal header row — [STAGE PILL]  Name        HP 180 (Orb)
      const headerY = borderW + 46;
      const baselineY = headerY + 15;

      // Sleek beveled metallic Stage capsule on far left
      const pillX = borderW + 16;
      const pillW = 128;
      const pillH = 34;
      const pillY = headerY - pillH / 2 - 2;

      const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX, pillY + pillH);
      pillGrad.addColorStop(0, '#ffffff');
      pillGrad.addColorStop(0.45, '#e2e8f0');
      pillGrad.addColorStop(1, '#94a3b8');
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 17);
      ctx.fillStyle = pillGrad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.stroke();

      // Subtle top inner shine on pill
      roundRectPath(ctx, pillX + 3, pillY + 2, pillW - 6, pillH * 0.42, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'italic 900 18px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stageText, pillX + pillW / 2, pillY + 23);

      // Right-aligned Energy Orb + HP (aligned on exact same baseline as Pokémon Name)
      const orbR = 30;
      const orbX = w - borderW - 44;
      const orbY = headerY - 2;
      drawEnergyOrb(ctx, orbX, orbY, orbR, pokemon.type);

      ctx.textAlign = 'right';
      ctx.fillStyle = textColor;
      ctx.font = '900 50px Inter, sans-serif';
      const hpX = orbX - orbR - 12;
      ctx.fillText(String(pokemon.hp), hpX, baselineY);

      const hpNumWidth = ctx.measureText(String(pokemon.hp)).width;
      ctx.font = '800 20px Inter, sans-serif';
      const hpLabelX = hpX - hpNumWidth - 5;
      ctx.fillText('HP', hpLabelX, baselineY - 1);
      const hpLeftEdge = hpLabelX - ctx.measureText('HP').width;

      // Pokémon Name sits cleanly to the right of the Stage pill on the same row
      const nameX = pillX + pillW + 18;
      const maxNameW = Math.max(160, hpLeftEdge - nameX - 18);
      let nameSize = 48;
      ctx.font = `900 ${nameSize}px Inter, sans-serif`;
      while (ctx.measureText(pokemon.name).width > maxNameW && nameSize > 28) {
        nameSize -= 2;
        ctx.font = `900 ${nameSize}px Inter, sans-serif`;
      }
      ctx.fillStyle = textColor;
      ctx.textAlign = 'left';
      ctx.fillText(pokemon.name, nameX, baselineY);

      // "Evolves from ..." tucked cleanly below the header row above the art frame
      if (pokemon.evolvesFrom) {
        ctx.fillStyle = subTextColor;
        ctx.font = 'italic 700 17px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Evolves from ${pokemon.evolvesFrom}`, borderW + 30, headerY + 38);
        artY = borderW + 108;
        artH = 530;
      } else {
        artY = borderW + 96;
        artH = 542;
      }
    } else {
      // CLASSIC TCG LAYOUT (WotC Base Set): Top micro-stage row, then generous gap above bold serif Name & HP
      const pillX = borderW + 18;
      const pillY = borderW + 10;
      const pillW = 114;
      const pillH = 26;

      const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX, pillY + pillH);
      pillGrad.addColorStop(0, '#fef9c3');
      pillGrad.addColorStop(0.5, '#fde047');
      pillGrad.addColorStop(1, '#ca8a04');
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 13);
      ctx.fillStyle = pillGrad;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'italic 900 15px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stageText, pillX + pillW / 2, pillY + 18);

      if (pokemon.evolvesFrom) {
        ctx.fillStyle = subTextColor;
        ctx.font = 'italic 700 17px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Evolves from ${pokemon.evolvesFrom}`, pillX + pillW + 14, pillY + 19);
      }

      const baselineY = borderW + 84;
      const orbR = 28;
      const orbX = w - borderW - 44;
      const orbY = baselineY - 16;
      drawEnergyOrb(ctx, orbX, orbY, orbR, pokemon.type);

      // Classic crimson/dark HP readout
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.isDarkBody ? '#f8fafc' : '#b91c1c';
      ctx.font = '900 46px Inter, sans-serif';
      const hpStr = `${pokemon.hp} HP`;
      const hpX = orbX - orbR - 12;
      ctx.fillText(hpStr, hpX, baselineY);
      const hpLeftEdge = hpX - ctx.measureText(hpStr).width;

      // Bold serif Pokémon Name with clear separation below the Stage pill
      const nameX = borderW + 20;
      const maxNameW = Math.max(180, hpLeftEdge - nameX - 18);
      let nameSize = 48;
      ctx.font = `900 ${nameSize}px "Playfair Display", Georgia, serif`;
      while (ctx.measureText(pokemon.name).width > maxNameW && nameSize > 28) {
        nameSize -= 2;
        ctx.font = `900 ${nameSize}px "Playfair Display", Georgia, serif`;
      }
      ctx.fillStyle = textColor;
      ctx.textAlign = 'left';
      ctx.fillText(pokemon.name, nameX, baselineY);

      artY = borderW + 106;
      artH = 532;
    }

    /* --- 4. ILLUSTRATION WINDOW & BEVELED FRAME --- */
    const artX = borderW + 30;
    const artW = w - (borderW + 30) * 2;

    // Beveled metallic art frame (Gold in Classic, Silver in Modern)
    const frameGrad = ctx.createLinearGradient(artX, artY, artX + artW, artY + artH);
    if (isClassic) {
      frameGrad.addColorStop(0, '#fef08a');
      frameGrad.addColorStop(0.35, '#ca8a04');
      frameGrad.addColorStop(0.65, '#fde047');
      frameGrad.addColorStop(1, '#a16207');
    } else {
      frameGrad.addColorStop(0, '#f8fafc');
      frameGrad.addColorStop(0.35, '#94a3b8');
      frameGrad.addColorStop(0.65, '#e2e8f0');
      frameGrad.addColorStop(1, '#64748b');
    }
    roundRectPath(ctx, artX - 10, artY - 10, artW + 20, artH + 20, 10);
    ctx.fillStyle = frameGrad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.stroke();

    // Mask: Art frame = Green channel
    roundRectPath(mCtx, artX - 10, artY - 10, artW + 20, artH + 20, 10);
    mCtx.fillStyle = 'rgb(0, 235, 30)';
    mCtx.fill();

    // Mask: Art window background = Red channel (255) -> Primary Holo Foil Zone!
    mCtx.fillStyle = 'rgb(255, 40, 0)';
    mCtx.fillRect(artX, artY, artW, artH);

    // Draw Scenic Type-Themed Art Background
    drawScenicArtBackground(ctx, artX, artY, artW, artH, pokemon.type);

    // Oversized copy of the scenery for the parallax layer
    const bgW = Math.round(artW * (1 + ART_BG_MARGIN * 2));
    const bgH = Math.round(artH * (1 + ART_BG_MARGIN * 2));
    if (artBgCanvas.width !== bgW || artBgCanvas.height !== bgH) {
      artBgCanvas.width = bgW;
      artBgCanvas.height = bgH;
      // GPU storage is sized on first upload, so a new size needs a fresh texture
      artBgTexture.dispose();
      artBgTexture = new THREE.CanvasTexture(artBgCanvas);
      artBgTexture.colorSpace = THREE.SRGBColorSpace;
      holoMaterial.uniforms.uArtBgTex.value = artBgTexture;
    }
    drawScenicArtBackground(artBgCtx, 0, 0, bgW, bgH, pokemon.type);
    artBgTexture.needsUpdate = true;
    artRect.set(artX / CARD_W, 1 - (artY + artH) / CARD_H, (artX + artW) / CARD_W, 1 - artY / CARD_H);
    artDepth.set(ART_BG_DEPTH / ((artW / CARD_W) * cardWidth), ART_BG_DEPTH / ((artH / CARD_H) * cardHeight));

    // Update 3D Pop-Out layer textures and position
    updatePopOutArtwork(artworkImg, artY, artH, artW);

    // Draw Crisp Official PokéAPI Artwork flat on card ONLY when 3D Pop-Out is OFF
    if (!state.popOut3D && artworkImg && artworkImg.complete && artworkImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(artX, artY, artW, artH);
      ctx.clip();

      const pad = 22;
      const maxW = artW - pad * 2;
      const maxH = artH - pad * 2;
      const scale = Math.min(maxW / artworkImg.naturalWidth, maxH / artworkImg.naturalHeight);
      const drawW = artworkImg.naturalWidth * scale;
      const drawH = artworkImg.naturalHeight * scale;
      const dx = artX + (artW - drawW) / 2;
      const dy = artY + (artH - drawH) / 2;

      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      ctx.drawImage(artworkImg, dx, dy, drawW, drawH);
      ctx.restore();

      // Keep Pokémon silhouette opaque in Cosmos/Modern Holo by masking out Red channel over the character
      mCtx.save();
      mCtx.beginPath();
      mCtx.rect(artX, artY, artW, artH);
      mCtx.clip();
      mCtx.globalCompositeOperation = 'source-atop';
      // Draw dark mask over character so holo shines AROUND the Pokémon, not over its face
      const tempC = document.createElement('canvas');
      tempC.width = Math.ceil(drawW);
      tempC.height = Math.ceil(drawH);
      const tCtx = tempC.getContext('2d');
      tCtx.drawImage(artworkImg, 0, 0, tempC.width, tempC.height);
      tCtx.globalCompositeOperation = 'source-in';
      tCtx.fillStyle = 'rgba(18, 18, 18, 0.92)';
      tCtx.fillRect(0, 0, tempC.width, tempC.height);
      mCtx.drawImage(tempC, dx, dy, drawW, drawH);
      mCtx.restore();
    }

    // Subtle inner drop shadow on art window
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(artX, artY, artW, artH);

    /* --- 5. AUTHENTIC POKÉDEX INFO BAR --- */
    const infoY = artY + artH + 16;
    const infoH = 34;
    const infoGrad = ctx.createLinearGradient(artX, infoY, artX + artW, infoY);
    if (isClassic) {
      infoGrad.addColorStop(0, '#eab308');
      infoGrad.addColorStop(0.5, '#fef08a');
      infoGrad.addColorStop(1, '#ca8a04');
    } else {
      infoGrad.addColorStop(0, '#cbd5e1');
      infoGrad.addColorStop(0.5, '#f8fafc');
      infoGrad.addColorStop(1, '#cbd5e1');
    }
    roundRectPath(ctx, artX + 12, infoY, artW - 24, infoH, 6);
    ctx.fillStyle = infoGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'italic 700 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    const htStr = formatHeightImperial(pokemon.heightDm);
    const wtStr = formatWeightLbs(pokemon.weightHg);
    const genusStr = pokemon.genus || 'Pokémon';
    ctx.fillText(
      `NO. ${String(pokemon.id).padStart(4, '0')}   ${genusStr}   HT: ${htStr}   WT: ${wtStr}`,
      w / 2,
      infoY + 23
    );

    /* --- 6. AUTHENTIC ATTACKS SECTION (2 ROWS) --- */
    const moves = (pokemon.moves && pokemon.moves.length >= 2) ? pokemon.moves.slice(0, 2) : ICONIC_POKEMON[0].moves;
    let moveY = infoY + 86;

    moves.forEach((mv, idx) => {
      if (idx === 1) {
        // Subtle divider line between attacks
        ctx.strokeStyle = theme.isDarkBody ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(artX, moveY - 46);
        ctx.lineTo(artX + artW, moveY - 46);
        ctx.stroke();
      }

      // Energy Cost Orbs (1–4)
      const costs = Array.isArray(mv.cost) ? mv.cost : [pokemon.type, 'normal'];
      const orbRadius = 18;
      costs.slice(0, 4).forEach((cType, cIdx) => {
        drawEnergyOrb(ctx, artX + 20 + cIdx * 42, moveY + 6, orbRadius, cType);
      });

      // Attack Name
      const nameX = artX + Math.max(costs.length, 2) * 42 + 24;
      ctx.fillStyle = textColor;
      ctx.font = isClassic ? '900 36px "Playfair Display", Georgia, serif' : '800 34px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(mv.name, nameX, moveY + 18);

      // Attack Damage
      if (mv.dmg) {
        ctx.textAlign = 'right';
        ctx.font = '900 42px Inter, sans-serif';
        ctx.fillText(String(mv.dmg), artX + artW - 6, moveY + 20);
      }

      // Concise Attack Effect Text
      if (mv.desc) {
        ctx.textAlign = 'left';
        ctx.fillStyle = subTextColor;
        ctx.font = '500 21px Inter, sans-serif';
        wrapText(ctx, mv.desc, artX + 8, moveY + 56, artW - 16, 26, 2);
      }

      moveY += 162;
    });

    /* --- 7. WEAKNESS / RESISTANCE / RETREAT BAR --- */
    const wrY = 1142;
    const wrGrad = ctx.createLinearGradient(artX, wrY, artX + artW, wrY);
    wrGrad.addColorStop(0, 'rgba(255,255,255,0.72)');
    wrGrad.addColorStop(0.5, 'rgba(241,245,249,0.88)');
    wrGrad.addColorStop(1, 'rgba(255,255,255,0.72)');
    roundRectPath(ctx, artX - 4, wrY, artW + 8, 52, 26);
    ctx.fillStyle = wrGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Weakness
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Weakness', artX + 20, wrY + 32);
    if (theme.weak) {
      drawEnergyOrb(ctx, artX + 132, wrY + 26, 15, theme.weak);
      ctx.font = '900 22px Inter, sans-serif';
      ctx.fillText('×2', artX + 154, wrY + 34);
    } else {
      ctx.fillText('—', artX + 126, wrY + 32);
    }

    // Resistance
    ctx.font = '800 18px Inter, sans-serif';
    ctx.fillText('Resistance', artX + 280, wrY + 32);
    if (theme.res) {
      drawEnergyOrb(ctx, artX + 402, wrY + 26, 15, theme.res);
      ctx.font = '900 22px Inter, sans-serif';
      ctx.fillText('-30', artX + 424, wrY + 34);
    } else {
      ctx.fillText('—', artX + 398, wrY + 32);
    }

    // Retreat
    ctx.font = '800 18px Inter, sans-serif';
    ctx.fillText('Retreat', artX + 580, wrY + 32);
    const retreatCount = Math.max(1, Math.min(3, pokemon.retreat || 2));
    for (let r = 0; r < retreatCount; r++) {
      drawEnergyOrb(ctx, artX + 674 + r * 36, wrY + 26, 15, 'normal');
    }

    /* --- 8. AUTHENTIC BOTTOM FOOTER & FLAVOR BOX --- */
    const footY = 1216;

    // Left Column: Illustrator + Regulation Mark + Collector # + Rarity
    ctx.fillStyle = textColor;
    ctx.font = 'italic 700 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    const illus = pokemon.illustrator || ILLUSTRATORS[pokemon.id % ILLUSTRATORS.length];
    ctx.fillText(`Illus. ${illus}`, artX, footY + 24);

    let colX = artX;
    if (!isClassic) {
      // Modern Regulation Mark Box ("H")
      roundRectPath(ctx, colX, footY + 42, 34, 34, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 22px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('H', colX + 17, footY + 67);
      colX += 46;
    }

    // Collector Number & Rarity Star
    ctx.fillStyle = textColor;
    ctx.font = '900 22px Inter, sans-serif';
    ctx.textAlign = 'left';
    const rarityStar = state.isShiny ? '★★★' : '★';
    ctx.fillText(`${String(pokemon.id).padStart(3, '0')}/165  ${rarityStar}`, colX, footY + 67);

    // Right Column: Italicized Pokédex Flavor Text Box
    const flavX = w * 0.44;
    const flavW = artX + artW - flavX;
    roundRectPath(ctx, flavX, footY + 4, flavW, 88, 10);
    ctx.fillStyle = theme.isDarkBody ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.35)';
    ctx.fill();
    ctx.strokeStyle = theme.isDarkBody ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = 'italic 600 18px Inter, sans-serif';
    ctx.textAlign = 'left';
    wrapText(ctx, pokemon.flavor, flavX + 14, footY + 30, flavW - 28, 22, 3);

    // Micro-print Copyright Line
    ctx.fillStyle = subTextColor;
    ctx.font = '600 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('©2025 Pokémon / Nintendo / Creatures / GAME FREAK', w / 2, h - borderW - 18);

    frontTexture.needsUpdate = true;
    maskTexture.needsUpdate = true;
  }

  /* =========================================================================
     5. CUSTOM GLSL HOLOGRAPHIC SHADER MATERIAL (6 AUTHENTIC FOIL STYLES)
     ========================================================================= */
  const holoVertexShader = `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    varying vec3 vTangent;
    varying vec3 vBitangent;

    void main() {
      vUv = uv;
      vTangent = normalize((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
      vBitangent = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vViewDir = normalize(-mvPosition.xyz);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const holoFragmentShader = `
    uniform sampler2D uCardTex;
    uniform sampler2D uMaskTex;
    uniform sampler2D uEtchTex;
    uniform float uTime;
    uniform vec2 uPointer;
    uniform int uHoloStyle;
    uniform float uIntensity;
    uniform float uIsShiny;
    uniform sampler2D uArtBgTex;
    uniform vec4 uArtRect;
    uniform vec2 uArtDepth;
    uniform float uArtMargin;
    uniform float uArtParallax;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vViewDir;
    varying vec3 vTangent;
    varying vec3 vBitangent;

    vec3 rainbow(float t) {
      vec3 a = vec3(0.5, 0.5, 0.5);
      vec3 b = vec3(0.5, 0.5, 0.5);
      vec3 c = vec3(1.0, 1.0, 1.0);
      vec3 d = vec3(0.00, 0.33, 0.67);
      return a + b * cos(6.28318 * (c * t + d));
    }

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float sparkleLayer(vec2 uv, float scale, float threshold, float angleShift) {
      vec2 grid = floor(uv * scale);
      vec2 f = fract(uv * scale) - 0.5;
      float rnd = hash(grid);
      if (rnd < threshold) return 0.0;
      float dist = length(f);
      float twinkle = 0.5 + 0.5 * sin(uTime * 3.5 + rnd * 40.0 + angleShift * 12.0);
      return smoothstep(0.35, 0.0, dist) * twinkle;
    }

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(vViewDir);
      float NdotV = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = pow(1.0 - NdotV, 2.8);

      vec2 parallaxUv = vUv + (V.xy * 0.015);
      vec4 baseColor = texture2D(uCardTex, vUv);
      vec4 mask = texture2D(uMaskTex, vUv);

      // Art-window parallax: trace the view ray down to the recessed scenery layer
      vec2 artMin = uArtRect.xy;
      vec2 artMax = uArtRect.zw;
      if (uArtParallax > 0.5 && all(greaterThanEqual(vUv, artMin)) && all(lessThanEqual(vUv, artMax))) {
        vec2 local = (vUv - artMin) / (artMax - artMin);
        vec2 vt = vec2(dot(V, normalize(vTangent)), dot(V, normalize(vBitangent)));
        float vz = max(dot(V, N), 0.15);
        vec2 shift = clamp(-vt / vz * uArtDepth, vec2(-uArtMargin * 0.95), vec2(uArtMargin * 0.95));
        vec3 scenery = texture2D(uArtBgTex, (local + uArtMargin + shift) / (1.0 + 2.0 * uArtMargin)).rgb;
        // Soft inner shadow along the window edge sells the depth
        vec2 edge = min(local, 1.0 - local);
        scenery *= mix(0.55, 1.0, smoothstep(0.0, 0.06, min(edge.x, edge.y)));
        // mask.r is dark over a flat-printed Pokémon: keep it on the surface, swap only the scenery
        float sceneryWeight = smoothstep(0.3, 0.9, mask.r);
        baseColor.rgb = mix(baseColor.rgb, scenery, sceneryWeight);
      }
      float etch = texture2D(uEtchTex, vUv * 1.4).r;

      float tiltPhase = (V.x * 1.85 + V.y * 1.45) + (uPointer.x * 0.65 - uPointer.y * 0.5);
      float diagCoord = parallaxUv.x * 1.45 + parallaxUv.y * 1.1;

      vec3 holoEffect = vec3(0.0);

      if (uHoloStyle == 0) {
        // 0: COSMOS HOLO (Galaxy/swirl holo strictly inside art background & metallic borders)
        vec3 spec = rainbow(diagCoord * 0.9 + tiltPhase);
        float swirl = 0.5 + 0.5 * sin(length(parallaxUv - vec2(0.5, 0.6)) * 28.0 - tiltPhase * 6.0);
        float stars1 = sparkleLayer(parallaxUv + vec2(tiltPhase * 0.03, 0.0), 40.0, 0.85, tiltPhase);
        float stars2 = sparkleLayer(parallaxUv - vec2(0.0, tiltPhase * 0.04), 76.0, 0.89, -tiltPhase);
        float zone = max(mask.r, mask.g * 0.65);
        holoEffect = (spec * (0.45 + 0.3 * swirl) + vec3(1.0, 0.96, 0.88) * (stars1 * 1.15 + stars2 * 0.9)) * zone;
      }
      else if (uHoloStyle == 1) {
        // 1: MODERN HOLO (Scarlet & Violet sleek diagonal prismatic sheen on art bg + silver border)
        float bands = pow(0.5 + 0.5 * sin(diagCoord * 14.0 + tiltPhase * 7.0), 2.0);
        vec3 spec = rainbow(diagCoord * 0.75 + tiltPhase * 1.15);
        float zone = max(mask.r, mask.g * 0.85);
        holoEffect = (spec * 0.55 + vec3(0.95) * bands * 0.25) * zone;
      }
      else if (uHoloStyle == 2) {
        // 2: REVERSE HOLO (Foil shimmer + subtle tiled watermark across card body; art window matte)
        vec3 spec = rainbow(diagCoord * 1.15 + tiltPhase);
        vec2 tile = fract(vUv * vec2(10.0, 14.0)) - 0.5;
        float watermark = smoothstep(0.32, 0.26, length(tile)) * 0.28;
        float glitter = sparkleLayer(parallaxUv, 82.0, 0.86, tiltPhase);
        float bodyZone = max(mask.b, mask.g * 0.5) * (1.0 - mask.r);
        holoEffect = (spec * (0.48 + watermark) + vec3(1.0) * glitter * 0.55) * bodyZone;
      }
      else if (uHoloStyle == 3) {
        // 3: FULL ART ETCHED (Full-card iridescent foil + etched concentric micro-ridges)
        vec3 spec = rainbow(diagCoord * 1.1 + tiltPhase + etch * 0.65);
        float ridgeLight = smoothstep(0.35, 0.75, etch) * 0.48;
        float glitter = sparkleLayer(parallaxUv, 95.0, 0.84, tiltPhase * 1.3);
        holoEffect = spec * (0.38 + ridgeLight) + vec3(1.0) * glitter * 0.75;
      }
      else if (uHoloStyle == 4) {
        // 4: RAINBOW RARE (Vivid spectral rainbow foil + etched texture + sparkling glitter)
        vec3 pastel = mix(vec3(0.95), rainbow(diagCoord * 1.25 + tiltPhase * 1.3 + etch * 0.4), 0.82);
        float glitter = sparkleLayer(parallaxUv, 98.0, 0.80, tiltPhase * 1.5);
        holoEffect = pastel * (0.45 + etch * 0.35) + vec3(1.0) * glitter * 0.95;
      }
      else {
        // 5: GOLD SECRET (Brushed metallic gold foil + etched texture + radiant specular highlights)
        vec3 gold1 = vec3(1.0, 0.86, 0.36);
        vec3 gold2 = vec3(0.92, 0.58, 0.12);
        float wave = 0.5 + 0.5 * sin(diagCoord * 7.5 + tiltPhase * 5.0 + etch * 3.0);
        vec3 goldTone = mix(gold2, gold1, wave);
        float sp1 = sparkleLayer(parallaxUv + vec2(tiltPhase * 0.04, 0.0), 70.0, 0.83, tiltPhase);
        float sp2 = sparkleLayer(parallaxUv - vec2(tiltPhase * 0.04, 0.0), 92.0, 0.85, -tiltPhase);
        holoEffect = goldTone * (0.45 + etch * 0.38) + vec3(1.0, 0.96, 0.72) * (sp1 + sp2) * 0.95;
      }

      // Diagonal specular glare sweep
      float glarePos = (vUv.x * 0.85 + vUv.y * 0.55) - (tiltPhase * 0.45 + 0.55);
      float glare = exp(-pow(glarePos * 5.5, 2.0)) * 0.36;

      // Fresnel edge shimmer
      vec3 fresnelColor = mix(rainbow(tiltPhase + 0.2), vec3(1.0, 0.9, 0.5), uIsShiny * 0.6);
      vec3 edgeGlow = fresnelColor * fresnel * 0.45;

      vec3 finalColor = baseColor.rgb + (holoEffect + edgeGlow + vec3(glare)) * uIntensity;
      gl_FragColor = vec4(finalColor, 1.0);
    }
  `;

  const holoMaterial = new THREE.ShaderMaterial({
    vertexShader: holoVertexShader,
    fragmentShader: holoFragmentShader,
    uniforms: {
      uCardTex:   { value: frontTexture },
      uMaskTex:   { value: maskTexture },
      uEtchTex:   { value: etchTexture },
      uTime:      { value: 0 },
      uPointer:   { value: new THREE.Vector2(0, 0) },
      uHoloStyle: { value: 0 },
      uIntensity: { value: 1.0 },
      uIsShiny:   { value: 0.0 },
      uArtBgTex:  { value: artBgTexture },
      uArtRect:   { value: artRect },
      uArtDepth:  { value: artDepth },
      uArtMargin: { value: ART_BG_MARGIN },
      uArtParallax: { value: 1.0 }
    }
  });

  /* =========================================================================
     6. 3D ROUNDED BEVELED CARD GEOMETRY
     ========================================================================= */
  function createRoundedRectShape(w, h, r) {
    const shape = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r);
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    return shape;
  }

  function normalizeShapeUVs(geometry, w, h) {
    const pos = geometry.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = (pos.getX(i) + w / 2) / w;
      uvs[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  const cardGroup = new THREE.Group();
  cardGroup.visible = false; // hidden until the first Pokémon is drawn; App shows a loader meanwhile
  scene.add(cardGroup);

  const cardWidth = 2.5;
  const cardHeight = 3.5;
  const cardDepth = 0.04;
  const cardRadius = 0.14;
  const cardShape = createRoundedRectShape(cardWidth, cardHeight, cardRadius);

  // Metallic Card Core & Beveled Edges
  const coreGeo = new THREE.ExtrudeGeometry(cardShape, {
    depth: cardDepth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012
  });
  coreGeo.center();

  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.78,
    roughness: 0.24
  });
  const edgeMesh = new THREE.Mesh(coreGeo, edgeMat);
  cardGroup.add(edgeMesh);

  // Front Face (Custom GLSL Holographic Shader)
  const frontGeo = new THREE.ShapeGeometry(cardShape, 24);
  normalizeShapeUVs(frontGeo, cardWidth, cardHeight);
  const frontMesh = new THREE.Mesh(frontGeo, holoMaterial);
  frontMesh.position.z = cardDepth / 2 + 0.013;
  cardGroup.add(frontMesh);

  // Back Face (Authentic Semi-Gloss Cardstock Sheen — not metallic holo)
  const backGeo = new THREE.ShapeGeometry(cardShape, 24);
  normalizeShapeUVs(backGeo, cardWidth, cardHeight);
  const backMat = new THREE.MeshStandardMaterial({
    map: backTexture,
    metalness: 0.08,
    roughness: 0.38
  });
  const backMesh = new THREE.Mesh(backGeo, backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -(cardDepth / 2 + 0.013);
  cardGroup.add(backMesh);

  /* =========================================================================
     6B. OPTIONAL 3D TRANSPARENT ACRYLIC PSA GRADED SLAB CASE
     ========================================================================= */
  const psaSlabGroup = new THREE.Group();
  psaSlabGroup.visible = false;
  cardGroup.add(psaSlabGroup);

  const slabW = 3.05;
  const slabH = 4.95;
  const slabDepth = 0.22;
  const slabShape = createRoundedRectShape(slabW, slabH, 0.16);

  // Clear Acrylic Outer Shell
  const slabOuterGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: slabDepth,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025
  });
  slabOuterGeo.center();

  const acrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    metalness: 0.05,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false
  });
  const slabShellMesh = new THREE.Mesh(slabOuterGeo, acrylicMat);
  slabShellMesh.position.y = 0.34;
  psaSlabGroup.add(slabShellMesh);

  // Subtle frosted acrylic outer rim highlight
  const slabEdges = new THREE.EdgesGeometry(slabOuterGeo, 28);
  const slabEdgeLines = new THREE.LineSegments(
    slabEdges,
    new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.38 })
  );
  slabEdgeLines.position.y = 0.34;
  psaSlabGroup.add(slabEdgeLines);

  // Internal Card Well Ridge Frame
  const wellGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(cardWidth + 0.08, cardHeight + 0.08, 0.08));
  const wellLines = new THREE.LineSegments(
    wellGeo,
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })
  );
  psaSlabGroup.add(wellLines);

  // PSA Header Labels (Front & Back inside top of slab)
  const labelW = 2.66;
  const labelH = 0.72;
  const labelGeo = new THREE.PlaneGeometry(labelW, labelH);

  const psaFrontLabelMesh = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({ map: psaFrontTex, roughness: 0.35, metalness: 0.05 })
  );
  psaFrontLabelMesh.position.set(0, 2.24, 0.02);
  psaSlabGroup.add(psaFrontLabelMesh);

  const psaBackLabelMesh = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({ map: psaBackTex, roughness: 0.35, metalness: 0.08 })
  );
  psaBackLabelMesh.rotation.y = Math.PI;
  psaBackLabelMesh.position.set(0, 2.24, -0.02);
  psaSlabGroup.add(psaBackLabelMesh);

  /* =========================================================================
     6C. 3D POP-OUT POKÉMON LAYER (FLOATING CUTOUT + DEPTH SLICES + SHADOW)
     ========================================================================= */
  const popOutGroup = new THREE.Group();
  cardGroup.add(popOutGroup);

  const popOutGeo = new THREE.PlaneGeometry(1, 1);

  // Cast shadow hovering just above the card art window
  const popOutShadowMat = new THREE.MeshBasicMaterial({
    map: popOutShadowTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const popOutShadowMesh = new THREE.Mesh(popOutGeo, popOutShadowMat);
  popOutShadowMesh.position.z = cardDepth / 2 + 0.018;
  popOutGroup.add(popOutShadowMesh);

  // Floating Pokémon container (smoothly animates out in Z)
  const popOutSpriteGroup = new THREE.Group();
  popOutGroup.add(popOutSpriteGroup);

  // Subtle dark-tinted volumetric depth slices behind the main Pokémon for 3D thickness at steep angles
  const depthSliceMat = new THREE.MeshStandardMaterial({
    map: popOutTex,
    color: 0x1e293b,
    transparent: true,
    alphaTest: 0.25,
    roughness: 0.55,
    metalness: 0.35,
    side: THREE.DoubleSide
  });
  const DEPTH_SLICE_COUNT = 5;
  for (let i = 1; i <= DEPTH_SLICE_COUNT; i++) {
    const slice = new THREE.Mesh(popOutGeo, depthSliceMat);
    slice.position.z = -i * 0.008;
    popOutSpriteGroup.add(slice);
  }

  // Crisp foreground Pokémon artwork plane
  const popOutMainMat = new THREE.MeshStandardMaterial({
    map: popOutTex,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.28,
    metalness: 0.08,
    side: THREE.DoubleSide
  });
  // Holo foil sheen on the pop-out Pokémon. Shares the card shader's uniform objects, so time,
  // pointer, Foil Intensity and Shiny stay in sync with the card without extra wiring.
  const popOutHoloUniform = { value: 1.0 }; // Pop-Out Holo toggle
  popOutMainMat.onBeforeCompile = (shader) => {
    const { uTime, uPointer, uIntensity, uIsShiny } = holoMaterial.uniforms;
    Object.assign(shader.uniforms, { uTime, uPointer, uIntensity, uIsShiny, uPopHolo: popOutHoloUniform });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        uniform vec2 uPointer;
        uniform float uIntensity;
        uniform float uIsShiny;
        uniform float uPopHolo;`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        // Diagonal rainbow bands that slide as the card tilts or the pointer moves
        float popTilt = normal.x * 1.8 + normal.y * 1.4 + uPointer.x * 0.65 - uPointer.y * 0.5;
        float popDiag = vMapUv.x * 1.3 + vMapUv.y;
        vec3 popSpec = 0.5 + 0.5 * cos(6.28318 * (popDiag * 0.9 + popTilt + vec3(0.0, 0.33, 0.67)));
        float popBand = pow(0.5 + 0.5 * sin(popDiag * 12.0 + popTilt * 7.0 + uTime * 0.6), 3.0);
        // Keep dark outlines crisp: sheen only on the lit parts of the artwork
        float popLum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 popTint = mix(popSpec, vec3(1.0, 0.85, 0.4), uIsShiny * 0.5);
        gl_FragColor.rgb += popTint * (0.1 + 0.3 * popBand) * smoothstep(0.08, 0.5, popLum) * uIntensity * uPopHolo;`);
  };
  const popOutMainMesh = new THREE.Mesh(popOutGeo, popOutMainMat);
  popOutSpriteGroup.add(popOutMainMesh);

  function updatePopOutArtwork(artworkImg, artY, artH, artW) {
    popOutCtx.clearRect(0, 0, popOutCanvas.width, popOutCanvas.height);
    popOutShadowCtx.clearRect(0, 0, popOutShadowCanvas.width, popOutShadowCanvas.height);

    if (!artworkImg || !artworkImg.complete || artworkImg.naturalWidth === 0) {
      popOutTex.needsUpdate = true;
      popOutShadowTex.needsUpdate = true;
      return;
    }

    // Draw crisp Pokémon centered inside square pop-out texture
    const pSize = popOutCanvas.width;
    const pPad = 24;
    const pScale = Math.min((pSize - pPad * 2) / artworkImg.naturalWidth, (pSize - pPad * 2) / artworkImg.naturalHeight);
    const pW = artworkImg.naturalWidth * pScale;
    const pH = artworkImg.naturalHeight * pScale;
    popOutCtx.drawImage(artworkImg, (pSize - pW) / 2, (pSize - pH) / 2, pW, pH);
    popOutTex.needsUpdate = true;

    // Draw soft darkened silhouette for the cast shadow on the card surface
    const sSize = popOutShadowCanvas.width;
    const sPad = 48;
    const sScale = Math.min((sSize - sPad * 2) / artworkImg.naturalWidth, (sSize - sPad * 2) / artworkImg.naturalHeight);
    const sW = artworkImg.naturalWidth * sScale;
    const sH = artworkImg.naturalHeight * sScale;
    popOutShadowCtx.save();
    popOutShadowCtx.filter = 'blur(12px)';
    popOutShadowCtx.drawImage(artworkImg, (sSize - sW) / 2, (sSize - sH) / 2, sW, sH);
    popOutShadowCtx.globalCompositeOperation = 'source-in';
    popOutShadowCtx.fillStyle = '#020617';
    popOutShadowCtx.fillRect(0, 0, sSize, sSize);
    popOutShadowCtx.restore();
    popOutShadowTex.needsUpdate = true;

    // Align 3D Pop-Out Group with the card's illustration window center
    const artCenterY = artY + artH / 2;
    const y3D = (0.5 - artCenterY / CARD_H) * cardHeight;
    const artH3D = (artH / CARD_H) * cardHeight;
    const artW3D = (artW / CARD_W) * cardWidth;
    const baseSpan = Math.min(artW3D, artH3D);

    popOutGroup.position.set(0, y3D, 0);
    // Scale slightly larger than art window so the Pokémon dramatically breaks out of the frame
    const popScale = baseSpan * 1.14;
    popOutSpriteGroup.scale.set(popScale, popScale, 1);
    popOutShadowMesh.scale.set(popScale * 1.04, popScale * 1.04, 1);
    popOutGroup.visible = state.popOut3D;
  }

  /* =========================================================================
     7. AMBIENT ELEMENTAL PARTICLES & SHINY GOLDEN BURST
     ========================================================================= */
  const PARTICLE_COUNT = 120;
  const pPositions = new Float32Array(PARTICLE_COUNT * 3);
  const pSpeeds = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pPositions[i * 3]     = (Math.random() - 0.5) * 12;
    pPositions[i * 3 + 1] = (Math.random() - 0.5) * 9;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1.5;
    pSpeeds[i] = 0.002 + Math.random() * 0.005;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xff6b2b,
    size: 0.065,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ambientParticles = new THREE.Points(particleGeo, particleMat);
  scene.add(ambientParticles);

  // Shiny Golden Sparkle Burst
  const BURST_COUNT = 90;
  const bPositions = new Float32Array(BURST_COUNT * 3);
  const bVelocities = [];
  for (let i = 0; i < BURST_COUNT; i++) {
    bPositions[i * 3] = 0;
    bPositions[i * 3 + 1] = 0;
    bPositions[i * 3 + 2] = 0;
    bVelocities.push(new THREE.Vector3());
  }
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(bPositions, 3));
  const burstMat = new THREE.PointsMaterial({
    color: 0xfde047,
    size: 0.14,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const burstParticles = new THREE.Points(burstGeo, burstMat);
  scene.add(burstParticles);

  let burstLife = 0;
  function triggerShinyBurst() {
    if (!state.showParticles) return;
    burstLife = 1.0;
    const pos = burstGeo.attributes.position.array;
    for (let i = 0; i < BURST_COUNT; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * 1.4;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 2.0;
      pos[i * 3 + 2] = 0.25;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.03 + Math.random() * 0.07;
      bVelocities[i].set(
        Math.cos(angle) * speed,
        Math.sin(angle) * speed + 0.02,
        (Math.random() - 0.3) * 0.05
      );
    }
    burstGeo.attributes.position.needsUpdate = true;
  }

  /* =========================================================================
     8. POKÉAPI INTEGRATION & ARTWORK LOADER
     ========================================================================= */
  const showToast = onToast;

  // Push a snapshot of UI-relevant state to React
  function notify(extra = {}) {
    const p = state.currentPokemon;
    onChange({
      pokemon: { ...p },
      evolutionChain: state.evolutionChain,
      activeEvoKey: (state.originalPokemon?.name || p.name).toLowerCase(),
      themeColor: (TYPE_THEMES[p.type] || TYPE_THEMES.normal).primary,
      cardEra: state.cardEra,
      holoStyle: state.holoStyle,
      isShiny: state.isShiny,
      showPsaSlab: state.showPsaSlab,
      popOut3D: state.popOut3D,
      popOutDepth: state.popOutDepth,
      foilIntensity: state.foilIntensity,
      autoSpin: state.autoSpin,
      spinSpeed: state.spinSpeed,
      cursorTilt: state.cursorTilt,
      floatBob: state.floatBob,
      showParticles: state.showParticles,
      artParallax: state.artParallax,
      popOutHolo: state.popOutHolo,
      ...extra
    });
  }

  function formatMoveName(raw) {
    return raw.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  function clonePokemonData(p) {
    return {
      ...p,
      moves: (p.moves || []).map(m => ({ ...m, cost: [...(m.cost || [])] }))
    };
  }

  function parseEvolutionChain(node, depth = 0, parentName = null, list = []) {
    if (!node || !node.species) return list;
    const rawName = node.species.name;
    const displayName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const stage = depth === 0 ? 'BASIC' : depth === 1 ? 'STAGE 1' : 'STAGE 2';
    list.push({
      key: rawName.toLowerCase(),
      name: displayName,
      stage,
      evolvesFrom: parentName
    });
    if (Array.isArray(node.evolves_to)) {
      node.evolves_to.forEach(child => parseEvolutionChain(child, depth + 1, displayName, list));
    }
    return list;
  }

  function syncEditorInputs() {
    const p = state.currentPokemon;
    const moves = p.moves || [];
    const m1 = moves[0] || { name: '', dmg: '', desc: '' };
    const m2 = moves[1] || { name: '', dmg: '', desc: '' };
    onEditorSync({
      name: p.name || '',
      hp: String(p.hp || 100),
      type: TYPE_THEMES[p.type] ? p.type : 'normal',
      stage: p.stage || 'BASIC',
      evolvesFrom: p.evolvesFrom || '',
      move1Name: m1.name || '',
      move1Dmg: m1.dmg || '',
      move1Desc: m1.desc || '',
      move2Name: m2.name || '',
      move2Dmg: m2.dmg || '',
      move2Desc: m2.desc || ''
    });
  }

  function applyCustomEdits(f) {
    const p = state.currentPokemon;
    const newHp = parseInt(f.hp, 10);

    p.name = f.name.trim() || 'Pokémon';
    p.hp = Number.isFinite(newHp) && newHp > 0 ? Math.min(990, newHp) : 100;
    p.type = TYPE_THEMES[f.type] ? f.type : 'normal';
    p.stage = f.stage;
    p.evolvesFrom = f.stage === 'BASIC' ? null : (f.evolvesFrom.trim() || null);

    const m1Cost = (p.moves?.[0]?.cost?.length) ? p.moves[0].cost.map((c, i) => i === 0 ? p.type : c) : [p.type, 'normal'];
    const m2Cost = (p.moves?.[1]?.cost?.length) ? p.moves[1].cost.map((c, i) => i < 2 ? p.type : c) : [p.type, p.type, 'normal'];

    p.moves = [
      { name: f.move1Name.trim() || 'Tackle', cost: m1Cost, dmg: f.move1Dmg.trim(), desc: f.move1Desc.trim() },
      { name: f.move2Name.trim() || 'Hyper Beam', cost: m2Cost, dmg: f.move2Dmg.trim(), desc: f.move2Desc.trim() }
    ];

    renderCardTextures(p, state.currentArtworkImg);
    drawPsaLabels(p);
    updateSceneTheme(p);
    notify();
  }

  function loadArtworkImage(id, isShiny) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const base = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork';
      img.src = isShiny ? `${base}/shiny/${id}.png` : `${base}/${id}.png`;
      img.onload = () => resolve(img);
      img.onerror = () => {
        // Fallback to non-shiny if shiny artwork is unavailable
        if (isShiny) {
          const fallbackImg = new Image();
          fallbackImg.crossOrigin = 'anonymous';
          fallbackImg.src = `${base}/${id}.png`;
          fallbackImg.onload = () => resolve(fallbackImg);
          fallbackImg.onerror = () => resolve(null);
        } else {
          resolve(null);
        }
      };
    });
  }

  async function loadPokemon(query) {
    const key = String(query).trim().toLowerCase();
    if (!key) return;

    notify({ loading: true });

    let pokeData = state.cache.get(key);
    if (!pokeData) {
      try {
        const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(key)}`);
        if (!res.ok) throw new Error('Pokémon not found');
        const data = await res.json();

        // Fetch species metadata (flavor text, genus, evolves_from, evolution_chain)
        let flavor = 'A rare and powerful holographic Pokémon.';
        let genus = 'Pokémon';
        let evolvesFrom = null;
        let stage = 'BASIC';
        let evoChain = [];

        try {
          const spRes = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${data.id}`);
          if (spRes.ok) {
            const spData = await spRes.json();
            const entry = spData.flavor_text_entries.find(e => e.language.name === 'en');
            if (entry) {
              flavor = entry.flavor_text.replace(/[\n\f\r]+/g, ' ').replace(/\s+/g, ' ').trim();
            }
            const genObj = spData.genera.find(g => g.language.name === 'en');
            if (genObj) genus = genObj.genus;
            if (spData.evolves_from_species && spData.evolves_from_species.name) {
              const rawPrev = spData.evolves_from_species.name;
              evolvesFrom = rawPrev.charAt(0).toUpperCase() + rawPrev.slice(1);
              stage = 'STAGE 1';
            }
            // Fetch full evolution chain for selectable evolving forms & accurate Stage 2 detection
            if (spData.evolution_chain?.url) {
              try {
                const evoRes = await fetch(spData.evolution_chain.url);
                if (evoRes.ok) {
                  const evoData = await evoRes.json();
                  evoChain = parseEvolutionChain(evoData.chain);
                  const selfNode = evoChain.find(e => e.key === data.name.toLowerCase());
                  if (selfNode) {
                    stage = selfNode.stage;
                    evolvesFrom = selfNode.evolvesFrom;
                  }
                }
              } catch (_) {}
            }
          }
        } catch (_) {}

        const mainType = data.types?.[0]?.type?.name || 'normal';
        const rawMoves = data.moves || [];
        const pickedMoves = [];
        if (rawMoves.length > 0) {
          const m1 = rawMoves[0].move.name;
          const m2 = rawMoves[Math.min(4, rawMoves.length - 1)].move.name;
          pickedMoves.push({
            name: formatMoveName(m1),
            cost: [mainType, 'normal'],
            dmg: String(40 + ((data.id * 7) % 5) * 10),
            desc: 'Flip a coin. If heads, your opponent’s Active Pokémon is now Paralyzed.'
          });
          pickedMoves.push({
            name: formatMoveName(m2 === m1 ? 'hyper-beam' : m2),
            cost: [mainType, mainType, 'normal'],
            dmg: `${100 + ((data.id * 11) % 7) * 10}+`,
            desc: 'Discard an Energy from this Pokémon.'
          });
        }

        const baseHp = data.stats?.[0]?.base_stat || 70;
        pokeData = {
          id: data.id,
          name: data.name.charAt(0).toUpperCase() + data.name.slice(1),
          type: mainType,
          hp: Math.round((baseHp * 1.5) / 10) * 10 + 40,
          stage,
          evolvesFrom,
          genus,
          heightDm: data.height || 10,
          weightHg: data.weight || 100,
          retreat: Math.min(3, Math.max(1, Math.round((data.weight || 100) / 350))),
          illustrator: ILLUSTRATORS[data.id % ILLUSTRATORS.length],
          moves: pickedMoves.length >= 2 ? pickedMoves : ICONIC_POKEMON[0].moves,
          flavor,
          evoChain
        };

        state.cache.set(String(data.id), pokeData);
        state.cache.set(data.name.toLowerCase(), pokeData);
      } catch (err) {
        const fallback = ICONIC_POKEMON.find(
          p => String(p.id) === key || p.name.toLowerCase() === key
        );
        if (fallback) {
          const fbNames = FALLBACK_EVO_CHAINS[fallback.id] || [];
          pokeData = {
            ...fallback,
            evoChain: fbNames.map((n, idx) => ({
              key: n,
              name: n.charAt(0).toUpperCase() + n.slice(1),
              stage: idx === 0 ? 'BASIC' : idx === 1 ? 'STAGE 1' : 'STAGE 2',
              evolvesFrom: idx > 0 ? fbNames[idx - 1].charAt(0).toUpperCase() + fbNames[idx - 1].slice(1) : null
            }))
          };
          showToast(`Loaded ${fallback.name} from offline showcase data.`);
        } else {
          notify({ loading: false });
          // First load failed (e.g. offline): fall back to built-in data instead of leaving the card hidden
          if (!cardGroup.visible) return loadPokemon(ICONIC_POKEMON[0].id);
          showToast(`Pokémon "${query}" not found. Try a name or #1–1025.`);
          return;
        }
      }
    }
    if (disposed) return;

    state.originalPokemon = clonePokemonData(pokeData);
    state.currentPokemon = clonePokemonData(pokeData);
    state.evolutionChain = pokeData.evoChain || [];

    const img = await loadArtworkImage(pokeData.id, state.isShiny);
    if (disposed) return;
    state.currentArtworkImg = img;

    renderCardTextures(state.currentPokemon, img);
    drawPsaLabels(state.currentPokemon);
    updateSceneTheme(state.currentPokemon);
    syncEditorInputs();
    cardGroup.visible = true;
    notify({ loading: false });
  }

  function updateSceneTheme(pokemon) {
    const theme = TYPE_THEMES[pokemon.type] || TYPE_THEMES.normal;
    particleMat.color.setHex(theme.particle);
    rimLight1.color.setHex(theme.particle);
  }

  /* =========================================================================
     9. POINTER, DRAG, TOUCH & ZOOM INTERACTIONS
     ========================================================================= */
  const canvasEl = renderer.domElement;

  canvasEl.addEventListener('pointerdown', (e) => {
    state.isDragging = true;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    canvasEl.setPointerCapture(e.pointerId);
  });

  canvasEl.addEventListener('pointermove', (e) => {
    // Normalized pointer coordinates for hover tilt & shader glare
    state.hoverX = (e.clientX / window.innerWidth) * 2 - 1;
    state.hoverY = -(e.clientY / window.innerHeight) * 2 + 1;

    if (state.isDragging) {
      const dx = e.clientX - state.dragStartX;
      const dy = e.clientY - state.dragStartY;
      state.targetRotY += dx * 0.009;
      state.targetRotX += dy * 0.009;
      state.targetRotX = Math.max(-1.25, Math.min(1.25, state.targetRotX));
      state.dragStartX = e.clientX;
      state.dragStartY = e.clientY;
    }
  });

  canvasEl.addEventListener('pointerup', (e) => {
    state.isDragging = false;
    try { canvasEl.releasePointerCapture(e.pointerId); } catch (_) {}
  });

  canvasEl.addEventListener('pointercancel', () => {
    state.isDragging = false;
  });

  // Scroll wheel zoom
  canvasEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.targetCameraZ += e.deltaY * 0.003;
    state.targetCameraZ = Math.max(3.3, Math.min(Math.max(8.5, defaultCameraZ() + 1), state.targetCameraZ));
  }, { passive: false });

  /* =========================================================================
     10. ACTIONS (called from React)
     ========================================================================= */
  async function rerenderWithArtwork() {
    const { id } = state.currentPokemon;
    const isShiny = state.isShiny;
    const img = await loadArtworkImage(id, isShiny);
    // Drop stale loads: shiny was toggled (or Pokémon changed) while this one was downloading
    if (disposed || isShiny !== state.isShiny || id !== state.currentPokemon.id) return;
    state.currentArtworkImg = img;
    renderCardTextures(state.currentPokemon, img);
    drawPsaLabels(state.currentPokemon);
    notify();
  }

  function setPopOut(on) {
    state.popOut3D = on;
    popOutGroup.visible = on;
    renderCardTextures(state.currentPokemon, state.currentArtworkImg);
  }

  function saveImage() {
    try {
      // Temporarily hide background particles and face the card front-on
      const prevAmbientVis = ambientParticles.visible;
      const prevBurstVis = burstParticles.visible;
      const prevRotX = cardGroup.rotation.x;
      const prevRotY = cardGroup.rotation.y;
      const prevRotZ = cardGroup.rotation.z;
      const prevPosY = cardGroup.position.y;

      ambientParticles.visible = false;
      burstParticles.visible = false;
      cardGroup.rotation.set(0, 0, 0);
      cardGroup.position.y = 0;

      // Save current renderer dimensions & pixel ratio
      const prevPixelRatio = renderer.getPixelRatio();
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;

      // Fit a dedicated camera to the whole card so zoom level and window shape never crop it
      const box = new THREE.Box3().setFromObject(cardGroup);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const exportCam = new THREE.PerspectiveCamera(camera.fov, size.x / size.y, 0.1, 100);
      const dist = (size.y / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.15 + size.z / 2;
      exportCam.position.set(center.x, center.y, center.z + dist);
      exportCam.lookAt(center);
      const exportH = 3200;
      const exportW = Math.round(exportH * exportCam.aspect);

      renderer.setPixelRatio(1);
      renderer.setSize(exportW, exportH, false);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, exportCam);

      const srcCanvas = renderer.domElement;
      const w = srcCanvas.width;
      const h = srcCanvas.height;

      // Copy high-res transparent WebGL frame to a temporary 2D canvas
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = w;
      tempCanvas.height = h;
      const tCtx = tempCanvas.getContext('2d');
      tCtx.drawImage(srcCanvas, 0, 0);

      // Immediately restore live renderer size, card transform, particles, and frame so there is no flicker
      renderer.setPixelRatio(prevPixelRatio);
      renderer.setSize(viewW, viewH, false);
      cardGroup.rotation.set(prevRotX, prevRotY, prevRotZ);
      cardGroup.position.y = prevPosY;
      ambientParticles.visible = prevAmbientVis;
      burstParticles.visible = prevBurstVis;
      renderer.render(scene, camera);

      // Find tight bounding box around non-transparent card pixels (step by 2px for speed)
      const imgData = tCtx.getImageData(0, 0, w, h).data;
      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const alpha = imgData[(y * w + x) * 4 + 3];
          if (alpha > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      // Create tightly cropped transparent export canvas with subtle padding
      let exportCanvas = tempCanvas;
      if (maxX > minX && maxY > minY) {
        const pad = 48;
        const cropX = Math.max(0, minX - pad);
        const cropY = Math.max(0, minY - pad);
        const cropW = Math.min(w - cropX, (maxX - minX) + pad * 2);
        const cropH = Math.min(h - cropY, (maxY - minY) + pad * 2);

        exportCanvas = document.createElement('canvas');
        exportCanvas.width = cropW;
        exportCanvas.height = cropH;
        const eCtx = exportCanvas.getContext('2d');
        eCtx.drawImage(tempCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
      }

      const p = state.currentPokemon;
      const safeName = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const holoSlug = HOLO_NAMES[state.holoStyle].toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const shinyTag = state.isShiny ? '-shiny' : '';
      const psaTag = state.showPsaSlab ? '-psa10' : '';
      const fileName = `pokeholo-${safeName}${shinyTag}-${holoSlug}${psaTag}.png`;

      const link = document.createElement('a');
      link.download = fileName;
      link.href = exportCanvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast(`Saved HD transparent PNG (${exportCanvas.width}×${exportCanvas.height})`, 'camera');
    } catch (err) {
      showToast('Unable to save image due to browser security restrictions.');
    }
  }

  // Responsive Resize Handler
  // shortcut: approximate size of the top-left title badge in px; measure the DOM if the badge layout changes a lot.
  const HEADER_RIGHT_PX = 300;
  const HEADER_BOTTOM_PX = 84;

  // Camera distance that keeps the whole card on screen and clear of the title badge.
  function defaultCameraZ() {
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const W = window.innerWidth;
    const H = window.innerHeight;
    const aspect = W / H;
    let z = Math.max(5.4, (cardWidth + 0.3) / aspect / (2 * tanHalf));
    // Only when the card would reach under the badge (narrow or short screens) reserve room above it
    const cardHalfPx = (cardWidth / 2) / (2 * z * tanHalf * aspect) * W;
    if (W / 2 - cardHalfPx < HEADER_RIGHT_PX) {
      const usable = Math.max(H - 2 * HEADER_BOTTOM_PX, H * 0.5);
      z = Math.max(z, (cardHeight + 0.2) * H / usable / (2 * tanHalf));
    }
    return state.showPsaSlab ? z * (6.4 / 5.4) : z;
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    state.targetCameraZ = defaultCameraZ();
  }
  state.cameraZ = state.targetCameraZ = defaultCameraZ();
  camera.position.z = state.cameraZ;
  window.addEventListener('resize', onResize);

  /* =========================================================================
     11. ANIMATION LOOP
     ========================================================================= */
  const clock = new THREE.Clock();
  let rafId = 0;
  let disposed = false;

  function animate() {
    rafId = requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();

    // Update shader uniforms
    holoMaterial.uniforms.uTime.value = elapsed;
    const pointerTargetX = state.cursorTilt ? state.hoverX : 0;
    const pointerTargetY = state.cursorTilt ? state.hoverY : 0;
    holoMaterial.uniforms.uPointer.value.lerp(
      new THREE.Vector2(pointerTargetX, pointerTargetY),
      0.08
    );

    // Auto-Showcase Spin
    if (state.autoSpin && !state.isDragging) {
      state.targetRotY += 0.008 * state.spinSpeed;
    }

    // Smooth spring-like interpolation for rotation + hover tilt
    const hoverTiltY = (state.isDragging || !state.cursorTilt) ? 0 : state.hoverX * 0.24;
    const hoverTiltX = (state.isDragging || !state.cursorTilt) ? 0 : -state.hoverY * 0.18;
    state.rotY += (state.targetRotY + hoverTiltY - state.rotY) * 0.085;
    state.rotX += (state.targetRotX + hoverTiltX - state.rotX) * 0.085;

    cardGroup.rotation.y = state.rotY;
    cardGroup.rotation.x = state.rotX;

    // Subtle floating bob (smoothly settles to center when turned OFF)
    const targetBobY = state.floatBob ? Math.sin(elapsed * 1.4) * 0.06 : 0;
    cardGroup.position.y += (targetBobY - cardGroup.position.y) * 0.1;

    // Animate 3D Pop-Out Pokémon depth & angle-reactive cast shadow
    if (state.popOut3D) {
      const basePopZ = state.popOutDepth;
      const breatheZ = state.floatBob ? Math.sin(elapsed * 2.2) * 0.012 : 0;
      const targetPopZ = basePopZ + breatheZ;
      popOutSpriteGroup.position.z += (targetPopZ - popOutSpriteGroup.position.z) * 0.14;

      // Shift shadow dynamically proportional to pop-out distance and card tilt
      const depthRatio = Math.max(0.15, state.popOutDepth / 0.21);
      popOutShadowMesh.position.x = (0.045 - Math.sin(cardGroup.rotation.y) * 0.075) * depthRatio;
      popOutShadowMesh.position.y = (-0.055 + Math.sin(cardGroup.rotation.x) * 0.075) * depthRatio;
    } else {
      popOutSpriteGroup.position.z += ((cardDepth / 2 + 0.015) - popOutSpriteGroup.position.z) * 0.15;
    }

    // Smooth camera zoom
    camera.position.z += (state.targetCameraZ - camera.position.z) * 0.1;

    // Animate ambient elemental particles
    if (state.showParticles) {
      const pPos = particleGeo.attributes.position.array;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        pPos[i * 3 + 1] += pSpeeds[i];
        pPos[i * 3] += Math.sin(elapsed + i) * 0.0012;
        if (pPos[i * 3 + 1] > 4.5) {
          pPos[i * 3 + 1] = -4.5;
        }
      }
      particleGeo.attributes.position.needsUpdate = true;
    }

    // Animate Shiny golden burst
    if (burstLife > 0) {
      burstLife -= 0.018;
      burstMat.opacity = Math.max(0, burstLife);
      const bPos = burstGeo.attributes.position.array;
      for (let i = 0; i < BURST_COUNT; i++) {
        bPos[i * 3]     += bVelocities[i].x;
        bPos[i * 3 + 1] += bVelocities[i].y;
        bPos[i * 3 + 2] += bVelocities[i].z;
        bVelocities[i].y -= 0.0008; // gentle gravity
      }
      burstGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }

  /* =========================================================================
     12. INITIALIZE
     ========================================================================= */
  generateEtchTexture();
  drawCardBack(); // procedural fallback until the real card back image loads
  const cardBackImg = new Image();
  cardBackImg.onload = () => {
    if (disposed) return;
    backCtx.clearRect(0, 0, CARD_W, CARD_H);
    backCtx.drawImage(cardBackImg, 0, 0, CARD_W, CARD_H);
    backTexture.needsUpdate = true;
  };
  cardBackImg.src = cardBackUrl;
  loadPokemon(dailyPokemonId());
  animate();

  return {
    loadPokemon,
    applyCustomEdits,
    saveImage,
    setEra(era) {
      state.cardEra = era;
      rerenderWithArtwork();
    },
    setHoloStyle(style) {
      state.holoStyle = style;
      holoMaterial.uniforms.uHoloStyle.value = style;
      drawPsaLabels(state.currentPokemon);
      notify();
    },
    toggleShiny() {
      state.isShiny = !state.isShiny;
      holoMaterial.uniforms.uIsShiny.value = state.isShiny ? 1.0 : 0.0;
      if (state.isShiny) {
        triggerShinyBurst();
        showToast(`Shiny ${state.currentPokemon.name} activated!`, 'star');
      }
      notify();
      rerenderWithArtwork();
    },
    toggleAutoSpin() {
      state.autoSpin = !state.autoSpin;
      notify();
    },
    togglePsaSlab() {
      state.showPsaSlab = !state.showPsaSlab;
      psaSlabGroup.visible = state.showPsaSlab;
      if (state.showPsaSlab) {
        state.targetCameraZ = Math.max(state.targetCameraZ, defaultCameraZ());
        showToast('PSA GEM MT 10 Graded Slab enabled!', 'shield');
      } else {
        state.targetCameraZ = defaultCameraZ();
      }
      notify();
    },
    toggleCursorTilt() {
      state.cursorTilt = !state.cursorTilt;
      showToast(state.cursorTilt ? 'Cursor movement enabled' : 'Cursor movement turned OFF', 'cursor');
      notify();
    },
    toggleFloatBob() {
      state.floatBob = !state.floatBob;
      showToast(state.floatBob ? 'Floating motion enabled' : 'Floating motion turned OFF', 'updown');
      notify();
    },
    togglePopOut() {
      setPopOut(!state.popOut3D);
      showToast(state.popOut3D ? '3D Pop-Out Pokémon enabled!' : 'Flat classic card artwork', state.popOut3D ? 'cube' : 'photo');
      notify();
    },
    toggleParticles() {
      state.showParticles = !state.showParticles;
      ambientParticles.visible = state.showParticles;
      burstParticles.visible = state.showParticles;
      showToast(state.showParticles ? 'Particles enabled' : 'Particles turned OFF', 'sparkles');
      notify();
    },
    togglePopOutHolo() {
      state.popOutHolo = !state.popOutHolo;
      popOutHoloUniform.value = state.popOutHolo ? 1.0 : 0.0;
      showToast(state.popOutHolo ? 'Pop-Out holo shimmer enabled' : 'Pop-Out holo shimmer turned OFF', 'cube');
      notify();
    },
    toggleArtParallax() {
      state.artParallax = !state.artParallax;
      holoMaterial.uniforms.uArtParallax.value = state.artParallax ? 1.0 : 0.0;
      showToast(state.artParallax ? 'Art window parallax enabled' : 'Art window parallax turned OFF', 'photo');
      notify();
    },
    setFoilIntensity(v) {
      state.foilIntensity = v;
      holoMaterial.uniforms.uIntensity.value = v;
      notify();
    },
    setSpinSpeed(v) {
      state.spinSpeed = v;
      // Adjusting speed implies the user wants it spinning
      state.autoSpin = true;
      notify();
    },
    setPopOutDepth(v) {
      state.popOutDepth = v;
      // Automatically enable 3D Pop-Out if user adjusts distance while it's OFF
      if (!state.popOut3D) setPopOut(true);
      notify();
    },
    restoreOriginal() {
      if (!state.originalPokemon) return;
      state.currentPokemon = clonePokemonData(state.originalPokemon);
      syncEditorInputs();
      renderCardTextures(state.currentPokemon, state.currentArtworkImg);
      drawPsaLabels(state.currentPokemon);
      updateSceneTheme(state.currentPokemon);
      notify();
      showToast('Restored original card details', 'refresh');
    },
    flip() {
      state.isFlipped = !state.isFlipped;
      state.targetRotY += Math.PI;
    },
    resetView() {
      state.isFlipped = false;
      state.targetRotY = 0;
      state.targetRotX = 0;
      state.targetCameraZ = defaultCameraZ();
      state.autoSpin = false;
      notify();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    renderer.forceContextLoss();
      canvasEl.remove();
    }
  };
}
