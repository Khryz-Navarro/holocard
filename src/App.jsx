import { useCallback, useEffect, useRef, useState } from 'react';
import { createEngine, dailyPokemonId } from './engine.js';
import pokeballUrl from './assets/pokeball.png';
import { TYPE_THEMES, ICONIC_POKEMON, HOLO_NAMES } from './data.js';

const chipClass = (active, activeCls = 'bg-cyan-500/25 border-cyan-400/60 text-cyan-100') =>
  active ? activeCls : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10';

const sectionLabel = 'text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5';
const fieldLabel = 'block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1';
const inputCls = 'bg-slate-900/90 border border-white/10 focus:border-cyan-400/60 rounded-lg py-1.5 text-xs text-white outline-none';

const ICONS = {
  star: 'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z',
  refresh: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  shield: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  cursor: 'M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122',
  updown: 'M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4',
  cube: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
  sparkles: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z',
  dice: 'M7 4h10a3 3 0 013 3v10a3 3 0 01-3 3H7a3 3 0 01-3-3V7a3 3 0 013-3zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01',
  camera: 'M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9zM15 13a3 3 0 11-6 0 3 3 0 016 0z',
  photo: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
  pencil: 'M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z',
};

function Icon({ name, className = 'w-3.5 h-3.5 shrink-0' }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[name]} />
    </svg>
  );
}

function Toggle({ icon, label, on, onColor = 'text-cyan-300', onClick, className = '' }) {
  return (
    <button
      onClick={onClick}
      className={`px-2 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1 transition-all active:scale-95 ${className}`}
    >
      <Icon name={icon} />
      <span>{label} <strong className={on ? onColor : 'text-slate-400'}>{on ? 'ON' : 'OFF'}</strong></span>
    </button>
  );
}

function Slider({ label, value, min, max, step, onChange }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">{label}</span>
        <span className="font-mono text-cyan-300 font-semibold">{value.toFixed(2)}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} className="w-full"
        onChange={(e) => onChange(parseFloat(e.target.value))} />
    </div>
  );
}

const ARTWORK_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork';
const REVEAL_KEY = 'holocard:lastDailyReveal';
const UI_SCALE_KEY = 'holocard:uiScale';
const UI_SIZES = [['S', 0.9], ['M', 1], ['L', 1.2], ['XL', 1.4]];

// Silhouette → reveal intro for the Pokémon of the Day. Plays once per local day; the user clicks to reveal.
function DailyReveal({ id, name, onDone }) {
  const [phase, setPhase] = useState('loading'); // loading → guess → reveal → out

  useEffect(() => {
    const img = new Image();
    img.onload = () => setPhase('guess');
    img.onerror = onDone; // no artwork, no intro
    img.src = `${ARTWORK_BASE}/${id}.png`;
  }, [id, onDone]);

  // The user's second click starts the fade-out; unmount once it has finished
  useEffect(() => {
    if (phase !== 'out') return;
    const t = setTimeout(onDone, 900); // matches revealFadeOut
    return () => clearTimeout(t);
  }, [phase, onDone]);

  const onClick = () => setPhase((ph) => ({ guess: 'reveal', reveal: 'out' }[ph] || ph));

  const loaded = phase !== 'loading';
  const tapWord = window.matchMedia('(hover: none)').matches ? 'Tap' : 'Click';
  const revealed = phase === 'reveal' || phase === 'out';

  return (
    <div role="dialog" aria-label="Pokémon of the Day" onClick={onClick}
      className={`daily-reveal fixed inset-0 z-50 flex flex-col items-center justify-center cursor-pointer select-none ${phase === 'out' ? 'is-out' : ''}`}>
      <div className="daily-reveal-rays" aria-hidden="true" />
      {revealed && <div className="daily-reveal-flash" aria-hidden="true" />}
      {/* Backdrop covers the card from the first paint; content waits for the artwork */}
      <div className="daily-reveal-content relative flex flex-col items-center justify-center">
      {!loaded ? (
        <svg className="relative w-10 h-10 text-amber-300 animate-spin-slow" viewBox="0 0 24 24" fill="none" aria-label="Loading">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
          <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
        </svg>
      ) : (<>
      <p className="hud daily-reveal-kicker relative text-[11px] sm:text-xs font-bold uppercase tracking-[0.35em] text-amber-200/90">Pokémon of the Day</p>
      <img src={`${ARTWORK_BASE}/${id}.png`} alt={revealed ? name || `Pokémon #${id}` : 'Mystery Pokémon silhouette'}
        className={`daily-reveal-art relative object-contain ${revealed ? 'is-revealed' : ''}`} draggable="false" />
      <h2 className={`daily-reveal-title relative font-extrabold tracking-tight text-center px-4 ${revealed ? 'text-white' : 'text-amber-300'}`}
        key={revealed ? 'name' : 'q'}>
        {revealed ? `It's ${name || `#${id}`}!` : "Who's that Pokémon?"}
      </h2>
      <button type="button" autoFocus={phase === 'guess' || phase === 'reveal'} key={revealed ? 'continue' : 'reveal'}
        className={`hud daily-reveal-btn relative px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-widest transition-all ${revealed ? 'text-slate-400' : 'bg-amber-400 text-slate-900 shadow-lg shadow-amber-500/30 hover:bg-amber-300 animate-pulse'}`}>
        {revealed ? `${tapWord} to continue` : `${tapWord} to reveal`}
      </button>
      </>)}
      </div>
    </div>
  );
}

// Mouse click-drag to scroll a horizontal row (touch already swipes natively).
// A drag past a few px swallows the click, so letting go over a chip doesn't select it.
function useDragScroll() {
  const drag = useRef({ down: false, moved: false, x: 0, left: 0 });
  return {
    onPointerDown: (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      Object.assign(drag.current, { down: true, moved: false, x: e.clientX, left: e.currentTarget.scrollLeft });
    },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d.down) return;
      const dx = e.clientX - d.x;
      if (Math.abs(dx) > 4) d.moved = true;
      if (d.moved) e.currentTarget.scrollLeft = d.left - dx;
    },
    onPointerUp: () => { drag.current.down = false; },
    onPointerLeave: () => { drag.current.down = false; },
    onClickCapture: (e) => {
      if (!drag.current.moved) return;
      drag.current.moved = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onDragStart: (e) => e.preventDefault()
  };
}

export default function App() {
  const containerRef = useRef(null);
  const engineRef = useRef(null);
  const [ui, setUi] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [toast, setToast] = useState({ msg: 'Notification', icon: null, visible: false });
  const [form, setForm] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [search, setSearch] = useState('');
  const iconicDrag = useDragScroll();
  const [uiScale, setUiScale] = useState(() => {
    try { return Number(localStorage.getItem(UI_SCALE_KEY)) || 1; } catch { return 1; }
  });
  useEffect(() => {
    document.documentElement.style.setProperty('--ui-scale', uiScale);
    try { localStorage.setItem(UI_SCALE_KEY, uiScale); } catch { /* storage blocked: size just isn't remembered */ }
  }, [uiScale]);
  const [dailyId] = useState(dailyPokemonId);
  const [showReveal, setShowReveal] = useState(() => {
    try { return localStorage.getItem(REVEAL_KEY) !== new Date().toDateString(); }
    catch { return true; } // storage blocked: just play it
  });
  const endReveal = useCallback(() => {
    // Mark seen only once it has played, so closing the tab mid-intro doesn't skip today's reveal
    try { localStorage.setItem(REVEAL_KEY, new Date().toDateString()); } catch { /* ignore */ }
    setShowReveal(false);
  }, []);

  useEffect(() => {
    let toastTimer;
    const engine = createEngine(containerRef.current, {
      onChange: ({ loading: l, ...snap }) => {
        setUi(snap);
        if (l !== undefined) setLoading(l);
        if (l === false) setCardReady(true);
      },
      onToast: (msg, icon = null) => {
        setToast({ msg, icon, visible: true });
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => setToast((t) => ({ ...t, visible: false })), 2800);
      },
      onEditorSync: setForm
    });
    engineRef.current = engine;
    return () => {
      clearTimeout(toastTimer);
      engine.dispose();
    };
  }, []);

  const engine = engineRef.current;

  const updateField = (key, value) => {
    const next = { ...form, [key]: value };
    // Clear "Evolves from" automatically when switching to BASIC
    if (key === 'stage' && value === 'BASIC') next.evolvesFrom = '';
    setForm(next);
    engine.applyCustomEdits(next);
  };

  const onSearch = (e) => {
    e.preventDefault();
    if (search.trim()) {
      engine.loadPokemon(search.trim());
      e.target.querySelector('input')?.blur();
    }
  };

  const p = ui?.pokemon;
  const subtitle = p
    ? `#${String(p.id).padStart(3, '0')} ${p.name}${ui.isShiny ? ' ★ Shiny' : ''} • ${ui.cardEra === 'classic' ? 'Classic' : 'Modern'} • ${HOLO_NAMES[ui.holoStyle]}`
    : '#006 Charizard • Modern • Cosmos Holo';
  const themeColor = ui?.themeColor || '#f97316';

  return (
    <>
      {/* 3D WebGL Container */}
      <div id="canvas-container" ref={containerRef} aria-label="Interactive 3D Pokémon Card" />

      {/* First-load placeholder where the card will appear */}
      <div role="status" aria-hidden={cardReady}
        className={`fixed inset-0 z-10 flex flex-col items-center justify-center pointer-events-none transition-opacity duration-500 ${cardReady ? 'opacity-0' : 'opacity-100'}`}>
        <img src={pokeballUrl} alt="" className="card-loader-ball w-14 h-14" draggable="false" />
        <div className="card-loader-shadow" aria-hidden="true" />
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-400">Loading card…</p>
      </div>

      {/* Top-Left Brand & Status Badge */}
      <div className="hud hud-brand fixed top-4 left-4 z-20 flex items-center gap-3 pointer-events-none">
        <div className="glass-panel rounded-2xl px-4 py-2.5 flex items-center gap-3 pointer-events-auto min-w-0">
          <div className="w-3 h-3 shrink-0 rounded-full transition-colors duration-500"
            style={{ backgroundColor: themeColor, boxShadow: `0 0 12px ${themeColor}` }} />
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white leading-tight">
              POKÉ<span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-300">HOLO</span> 3D
            </h1>
            <p className="text-[11px] text-slate-400 font-medium truncate" title={subtitle}>{subtitle}</p>
          </div>
        </div>

        {loading && (
          <div className="glass-panel rounded-full px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <svg className="w-4 h-4 animate-spin-slow" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
              <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
            </svg>
            <span>Fetching PokéAPI...</span>
          </div>
        )}
      </div>

      {showReveal && (
        <DailyReveal id={dailyId} name={ui?.pokemon?.id === dailyId ? ui.pokemon.name : null} onDone={endReveal} />
      )}

      {/* Credits */}
      <a href="https://github.com/Khryz-Navarro/holocard" target="_blank" rel="noopener noreferrer"
        className="hud fixed bottom-4 left-4 z-20 glass-panel rounded-full px-3.5 py-1.5 text-[11px] font-medium text-slate-400 hover:text-white transition-colors">
        Made by <span className="font-semibold text-cyan-300">Khryz Navarro</span>
      </a>

      {/* Toast Notification */}
      <div role="status" aria-live="polite"
        className={`hud fixed top-20 left-1/2 -translate-x-1/2 z-40 glass-panel rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium text-amber-200 border-amber-400/30 pointer-events-none transition-all duration-300 ${toast.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-[-8px]'}`}>
        <span className="flex items-center gap-2">{toast.icon && <Icon name={toast.icon} className="w-4 h-4 shrink-0" />}{toast.msg}</span>
      </div>

      {/* Settings Toggle Button */}
      <button
        title="Open Card Settings"
        aria-expanded={settingsOpen}
        aria-controls="settings-panel"
        onClick={() => setSettingsOpen((o) => !o)}
        className="hud fixed top-4 right-4 z-30 glass-panel hover:bg-white/10 active:scale-95 transition-all rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-100 flex items-center gap-2"
      >
        <svg className="w-4 h-4 text-cyan-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span>Settings</span>
      </button>

      {/* Settings Panel */}
      <aside id="settings-panel"
        className={`hud settings-panel ${settingsOpen ? '' : 'is-hidden'} fixed top-16 left-4 right-4 sm:left-auto sm:right-4 sm:w-[360px] max-h-[calc(100vh-5.5rem)] overflow-y-auto no-scrollbar z-30 glass-panel rounded-2xl p-4`}>
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200">Card Settings</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-slate-300 font-medium">Drag • Scroll</span>
          </div>
          <button onClick={() => setSettingsOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 transition-colors" aria-label="Close Settings">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {ui && (
          <div className="mt-3 space-y-3.5">
            {/* Quick Actions */}
            <div>
              <div className={sectionLabel}>Actions</div>
              <div className="grid grid-cols-3 gap-1.5">
                <button onClick={engine.flip} title="Flip Card 180°" className="px-2 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 active:scale-95 transition-all text-[11px] font-semibold text-slate-100 flex items-center justify-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-cyan-300 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>Flip</span>
                </button>
                <button onClick={engine.resetView} title="Reset Camera" className="px-2 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 active:scale-95 transition-all text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-slate-300 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  <span>Reset</span>
                </button>
                <button onClick={engine.saveImage} title="Save Card Snapshot as PNG" className="px-2 py-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 hover:bg-emerald-500/25 active:scale-95 transition-all text-[11px] font-semibold text-emerald-200 flex items-center justify-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-emerald-300 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span>Save PNG</span>
                </button>
              </div>
            </div>

            {/* Search + Random */}
            <form onSubmit={onSearch} className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name or #1–1025 (e.g. mew, 150)"
                  autoComplete="off"
                  aria-label="Search Pokémon"
                  className="w-full bg-slate-900/75 border border-white/10 focus:border-cyan-400/60 rounded-xl pl-3 pr-8 py-2 text-xs text-white placeholder:text-slate-400 outline-none transition-colors"
                />
                <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-300 p-1" aria-label="Search">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </button>
              </div>
              <button type="button" onClick={() => engine.loadPokemon(Math.floor(Math.random() * 1025) + 1)}
                className="px-3 py-2 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/30 text-indigo-200 text-xs font-semibold transition-all active:scale-95 flex items-center gap-1.5 shrink-0">
                <Icon name="dice" />
                <span>Random</span>
              </button>
            </form>

            {/* Quick-Pick Iconic Pokémon */}
            <div>
              <div className={sectionLabel}>Iconic Pokémon</div>
              <div {...iconicDrag} className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 cursor-grab active:cursor-grabbing select-none">
                {ICONIC_POKEMON.map((q) => (
                  <button key={q.id} type="button" onClick={() => engine.loadPokemon(q.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border whitespace-nowrap transition-all active:scale-95 ${chipClass(q.id === p.id)}`}>
                    <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle" style={{ background: TYPE_THEMES[q.type]?.primary }} aria-hidden="true" />{q.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Evolution Form Selector */}
            {ui.evolutionChain.length > 1 && (
              <div>
                <div className={sectionLabel}>Evolution Form</div>
                <div className="flex flex-wrap gap-1.5">
                  {ui.evolutionChain.map((entry, idx) => {
                    const active = entry.key === ui.activeEvoKey;
                    return (
                      <button key={entry.key} type="button"
                        title={`${entry.stage}${entry.evolvesFrom ? ` • Evolves from ${entry.evolvesFrom}` : ''}`}
                        onClick={() => !active && engine.loadPokemon(entry.key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all active:scale-95 ${chipClass(active, 'bg-amber-500/25 border-amber-400/60 text-amber-100')}`}>
                        {idx > 0 ? `→ ${entry.name}` : entry.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Card Era */}
            <div>
              <div className={sectionLabel}>Card Era</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[['modern', 'Modern (Silver)'], ['classic', 'Classic (Yellow)']].map(([era, label]) => (
                  <button key={era} onClick={() => engine.setEra(era)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${chipClass(ui.cardEra === era)}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Holo Foil Style */}
            <div>
              <div className={sectionLabel}>Holo Foil Style</div>
              <div className="grid grid-cols-3 gap-1.5">
                {HOLO_NAMES.map((name, i) => (
                  <button key={name} onClick={() => engine.setHoloStyle(i)}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${chipClass(ui.holoStyle === i)}`}>
                    {name}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-1.5">
              <Toggle icon="star" label="Shiny" on={ui.isShiny} onColor="text-amber-300" onClick={engine.toggleShiny} />
              <Toggle icon="refresh" label="Spin" on={ui.autoSpin} onClick={engine.toggleAutoSpin} />
              <Toggle icon="shield" label="PSA" on={ui.showPsaSlab} onColor="text-emerald-300" onClick={engine.togglePsaSlab} />
              <Toggle icon="cursor" label="Cursor" on={ui.cursorTilt} onClick={engine.toggleCursorTilt} />
              <Toggle icon="updown" label="Float" on={ui.floatBob} onClick={engine.toggleFloatBob} />
              <Toggle icon="cube" label="3D Pop-Out" on={ui.popOut3D} onClick={engine.togglePopOut}
                className={ui.popOut3D ? '!border-cyan-400/40 !bg-cyan-500/15 hover:!bg-cyan-500/25 !text-cyan-100' : ''} />
              <Toggle icon="sparkles" label="Particles" on={ui.showParticles} onClick={engine.toggleParticles} />
              <Toggle icon="photo" label="Parallax" on={ui.artParallax} onClick={engine.toggleArtParallax} />
              <Toggle icon="cube" label="Pop-Out Holo" on={ui.popOutHolo} onClick={engine.togglePopOutHolo} className="col-span-2" />
            </div>

            <Slider label="Foil Intensity" value={ui.foilIntensity} min="0.2" max="1.8" step="0.05" onChange={engine.setFoilIntensity} />
            <Slider label="Spin Speed" value={ui.spinSpeed} min="0.1" max="5" step="0.1" onChange={engine.setSpinSpeed} />
            <Slider label="Pop-Out Distance" value={ui.popOutDepth} min="0.04" max="0.55" step="0.01" onChange={engine.setPopOutDepth} />

            {/* UI Size (scales the settings and on-screen controls) */}
            <div>
              <div className={sectionLabel}>UI Size</div>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="UI size">
                {UI_SIZES.map(([label, scale]) => (
                  <button key={label} type="button" onClick={() => setUiScale(scale)} aria-pressed={uiScale === scale}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${chipClass(uiScale === scale)}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Card Editor */}
            {form && (
              <div className="pt-2 border-t border-white/10">
                <button type="button" onClick={() => setEditorOpen((o) => !o)} aria-expanded={editorOpen}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-100 transition-all">
                  <span className="flex items-center gap-1.5">
                    <Icon name="pencil" />
                    <span>Customize Card (Name, Stage & Skills)</span>
                  </span>
                  <svg className="w-4 h-4 text-slate-400 transition-transform duration-200" style={{ transform: editorOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                    fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {editorOpen && (
                  <div className="mt-2.5 space-y-2.5 p-2.5 rounded-xl bg-slate-950/60 border border-white/10">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label htmlFor="edit-name" className={fieldLabel}>Card Name</label>
                        <input id="edit-name" type="text" maxLength={24} placeholder="Pokémon Name" value={form.name}
                          onChange={(e) => updateField('name', e.target.value)} className={`w-full px-2.5 ${inputCls}`} />
                      </div>
                      <div>
                        <label htmlFor="edit-hp" className={fieldLabel}>HP</label>
                        <input id="edit-hp" type="number" min="10" max="990" step="10" value={form.hp}
                          onChange={(e) => updateField('hp', e.target.value)} className={`w-full px-2 ${inputCls}`} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="edit-type" className={fieldLabel}>Energy Type</label>
                        <select id="edit-type" value={form.type} onChange={(e) => updateField('type', e.target.value)} className={`w-full px-2 ${inputCls}`}>
                          {Object.keys(TYPE_THEMES).map((t) => (
                            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="edit-stage" className={fieldLabel}>Stage</label>
                        <select id="edit-stage" value={form.stage} onChange={(e) => updateField('stage', e.target.value)} className={`w-full px-2 ${inputCls}`}>
                          {['BASIC', 'STAGE 1', 'STAGE 2'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="edit-evolves-from" className={fieldLabel}>Evolves From (leave blank if Basic)</label>
                      <input id="edit-evolves-from" type="text" maxLength={24} placeholder="e.g. Charmeleon" value={form.evolvesFrom}
                        onChange={(e) => updateField('evolvesFrom', e.target.value)} className={`w-full px-2.5 ${inputCls}`} />
                    </div>

                    {[1, 2].map((n) => (
                      <div key={n} className="pt-1.5 border-t border-white/10 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Skill {n}</div>
                        <div className="grid grid-cols-3 gap-2">
                          <input type="text" maxLength={24} placeholder={`Skill ${n} Name`} aria-label={`Skill ${n} name`} value={form[`move${n}Name`]}
                            onChange={(e) => updateField(`move${n}Name`, e.target.value)} className={`col-span-2 px-2.5 ${inputCls}`} />
                          <input type="text" maxLength={6} placeholder="Dmg" aria-label={`Skill ${n} damage`} value={form[`move${n}Dmg`]}
                            onChange={(e) => updateField(`move${n}Dmg`, e.target.value)} className={`px-2 ${inputCls}`} />
                        </div>
                        <input type="text" maxLength={110} placeholder={`Skill ${n} effect description...`} aria-label={`Skill ${n} description`} value={form[`move${n}Desc`]}
                          onChange={(e) => updateField(`move${n}Desc`, e.target.value)} className={`w-full px-2.5 !text-[11px] !text-slate-200 ${inputCls}`} />
                      </div>
                    ))}

                    <button type="button" onClick={engine.restoreOriginal}
                      className="w-full mt-1 px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-300 transition-all active:scale-95">
                      <span className="flex items-center justify-center gap-1.5"><Icon name="refresh" />Restore Original Card Text</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
