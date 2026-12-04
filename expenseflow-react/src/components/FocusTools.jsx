import { useState, useEffect, useRef } from "react";

// ─── Audio ────────────────────────────────────────────────────────────────────

function playBeep(freq = 880, duration = 0.45, vol = 0.25) {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch {}
}

function playDone() {
  playBeep(523, 0.28, 0.2);
  setTimeout(() => playBeep(659, 0.28, 0.2), 320);
  setTimeout(() => playBeep(784, 0.5,  0.25), 640);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function z(n) { return String(n).padStart(2, "0"); }

function fmtSW(ms) {
  const cs   = Math.floor((ms % 1000) / 10);
  const secs = Math.floor(ms  / 1000)  % 60;
  const mins = Math.floor(ms  / 60000) % 60;
  const hrs  = Math.floor(ms  / 3600000);
  return hrs > 0
    ? `${z(hrs)}:${z(mins)}:${z(secs)}.${z(cs)}`
    : `${z(mins)}:${z(secs)}.${z(cs)}`;
}

function fmtCD(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h > 0 ? `${z(h)}:${z(m)}:${z(s)}` : `${z(m)}:${z(s)}`;
}

// ─── SVG icons for tabs ───────────────────────────────────────────────────────

const IcoStopwatch = () => (
  <svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="10" r="6.5"/>
    <path d="M9 7v3l2 2"/>
    <path d="M6.5 2h5"/>
    <path d="M9 2v1.5"/>
    <path d="M13.5 4.5l1 1"/>
  </svg>
);
const IcoPomodoro = () => (
  <svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="10" r="6.5"/>
    <path d="M9 7.5v2.5l1.5 1.5"/>
    <path d="M7 2c0 0 2-1 4 0"/>
    <path d="M9 1v2"/>
  </svg>
);
const IcoTimer = () => (
  <svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="10" r="6.5"/>
    <path d="M9 10V7"/>
    <path d="M12 1H6"/>
    <path d="M15 4l-1.5 1.5"/>
  </svg>
);

// ─── Stopwatch ────────────────────────────────────────────────────────────────

function Stopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps,    setLaps]    = useState([]);
  const intervalRef = useRef(null);
  const startRef    = useRef(0);
  const baseRef     = useRef(0);

  function start() {
    startRef.current = Date.now();
    intervalRef.current = setInterval(() => {
      setElapsed(baseRef.current + (Date.now() - startRef.current));
    }, 30);
    setRunning(true);
  }

  function stop() {
    clearInterval(intervalRef.current);
    baseRef.current += Date.now() - startRef.current;
    setRunning(false);
  }

  function reset() {
    clearInterval(intervalRef.current);
    baseRef.current = 0;
    setElapsed(0);
    setLaps([]);
    setRunning(false);
  }

  function lap() {
    setLaps(prev => {
      const prevTotal = prev.length > 0 ? prev[prev.length - 1].total : 0;
      return [...prev, { num: prev.length + 1, total: elapsed, split: elapsed - prevTotal }];
    });
  }

  useEffect(() => () => clearInterval(intervalRef.current), []);

  const best   = laps.length > 1 ? Math.min(...laps.map(l => l.split)) : null;
  const worst  = laps.length > 1 ? Math.max(...laps.map(l => l.split)) : null;

  return (
    <div className="ft-tool">
      <div className="ft-display-card">
        <div className="ft-time ft-time--lg">{fmtSW(elapsed)}</div>
        <div className="ft-controls">
          {running && (
            <button className="ft-btn ft-btn--ghost" onClick={lap}>Lap</button>
          )}
          {!running ? (
            <button className="ft-btn ft-btn--primary ft-btn--lg" onClick={start}>
              {elapsed > 0 ? "Resume" : "Start"}
            </button>
          ) : (
            <button className="ft-btn ft-btn--stop ft-btn--lg" onClick={stop}>Stop</button>
          )}
          {elapsed > 0 && !running && (
            <button className="ft-btn ft-btn--ghost" onClick={reset}>Reset</button>
          )}
        </div>
      </div>

      {laps.length > 0 && (
        <div className="ft-laps">
          <div className="ft-laps-head">
            <span>#</span><span>Split</span><span>Total</span>
          </div>
          {[...laps].reverse().map(l => {
            const isBest  = best  !== null && l.split === best;
            const isWorst = worst !== null && l.split === worst;
            return (
              <div key={l.num} className="ft-lap-row">
                <span className="ft-lap-num">Lap {l.num}</span>
                <span className={`ft-lap-split${isBest ? " ft-lap-split--best" : isWorst ? " ft-lap-split--worst" : ""}`}>
                  {fmtSW(l.split)}
                  {isBest  && <span className="ft-lap-tag ft-lap-tag--best">Best</span>}
                  {isWorst && <span className="ft-lap-tag ft-lap-tag--worst">Worst</span>}
                </span>
                <span className="ft-lap-total">{fmtSW(l.total)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Pomodoro ─────────────────────────────────────────────────────────────────

const RING_R = 100;
const RING_C = 2 * Math.PI * RING_R; // ≈ 628.3

const PHASES = {
  work:       { label: "Focus",        sub: "Stay in the zone",   ring: "#7c8cff", bg: "linear-gradient(145deg,#131840,#0d1030)" },
  shortBreak: { label: "Short Break",  sub: "Breathe & stretch",  ring: "#22c55e", bg: "linear-gradient(145deg,#0c2016,#091410)" },
  longBreak:  { label: "Long Break",   sub: "You earned it!",     ring: "#f59e0b", bg: "linear-gradient(145deg,#1f1800,#120f00)" },
};

const CFG_DEFAULT = { work: 25, shortBreak: 5, longBreak: 15, rounds: 4 };

function Pomodoro() {
  const [cfg,      setCfg]      = useState(CFG_DEFAULT);
  const [showCfg,  setShowCfg]  = useState(false);
  const [phase,    setPhase]    = useState("work");
  const [timeLeft, setTimeLeft] = useState(CFG_DEFAULT.work * 60);
  const [totalT,   setTotalT]   = useState(CFG_DEFAULT.work * 60);
  const [running,  setRunning]  = useState(false);
  const [sessions, setSessions] = useState(0);

  const cfgRef      = useRef(cfg);
  const phaseRef    = useRef(phase);
  const sessionsRef = useRef(sessions);
  useEffect(() => { cfgRef.current      = cfg;      }, [cfg]);
  useEffect(() => { phaseRef.current    = phase;    }, [phase]);
  useEffect(() => { sessionsRef.current = sessions; }, [sessions]);

  // Tick
  useEffect(() => {
    if (!running || timeLeft <= 0) return;
    const id = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(id);
  }, [running, timeLeft]);

  // Phase end
  useEffect(() => {
    if (!running || timeLeft !== 0) return;
    playBeep(880, 0.4); setTimeout(() => playBeep(660, 0.35), 500);

    const c   = cfgRef.current;
    const cur = phaseRef.current;
    const s   = sessionsRef.current;

    const newS     = cur === "work" ? s + 1 : s;
    const newPhase = cur !== "work" ? "work"
      : (newS % c.rounds === 0 ? "longBreak" : "shortBreak");
    const newTime  = newPhase === "work"       ? c.work * 60
                   : newPhase === "shortBreak" ? c.shortBreak * 60
                   : c.longBreak * 60;

    setSessions(newS);
    setPhase(newPhase);
    setTimeLeft(newTime);
    setTotalT(newTime);
    setRunning(false);
  }, [running, timeLeft]);

  function reset() {
    setRunning(false);
    const t = cfg.work * 60;
    setPhase("work"); setTimeLeft(t); setTotalT(t); setSessions(0);
  }

  function skip() {
    setRunning(false);
    const c   = cfg;
    const newS = phase === "work" ? sessions + 1 : sessions;
    const np  = phase !== "work" ? "work" : (newS % c.rounds === 0 ? "longBreak" : "shortBreak");
    const nt  = np === "work" ? c.work * 60 : np === "shortBreak" ? c.shortBreak * 60 : c.longBreak * 60;
    setSessions(newS); setPhase(np); setTimeLeft(nt); setTotalT(nt);
  }

  function updateCfg(key, val) {
    const n = Math.max(1, parseInt(val) || 1);
    setCfg(prev => ({ ...prev, [key]: n }));
    // If not running, reset timer to reflect new work duration
    if (!running && phase === "work") {
      const newT = key === "work" ? n * 60 : cfg.work * 60;
      setTimeLeft(newT); setTotalT(newT);
    }
  }

  const offset    = RING_C * (1 - (totalT > 0 ? timeLeft / totalT : 0));
  const ph        = PHASES[phase];
  const roundDots = sessions % cfg.rounds === 0 && phase === "longBreak"
    ? cfg.rounds : sessions % cfg.rounds;

  return (
    <div className="ft-tool">
      <div className="ft-pomodoro-wrap" style={{ background: ph.bg }}>

        {/* Ring */}
        <div className="ft-ring-wrap">
          <svg viewBox="0 0 240 240" className="ft-ring-svg" aria-hidden="true">
            <circle cx="120" cy="120" r={RING_R} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="10"/>
            <circle cx="120" cy="120" r={RING_R} fill="none"
              stroke={ph.ring} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={RING_C} strokeDashoffset={offset}
              transform="rotate(-90 120 120)"
              style={{ transition: "stroke-dashoffset .9s ease, stroke .5s ease" }}
            />
          </svg>
          <div className="ft-ring-inner">
            <div className="ft-ring-phase">{ph.label}</div>
            <div className="ft-time ft-time--ring">{fmtCD(timeLeft)}</div>
            <div className="ft-ring-sub">{ph.sub}</div>
          </div>
        </div>

        {/* Round dots */}
        <div className="ft-round-dots">
          {Array.from({ length: cfg.rounds }).map((_, i) => (
            <span key={i} className={`ft-round-dot${i < roundDots ? " ft-round-dot--done" : ""}`} />
          ))}
        </div>

        {/* Controls */}
        <div className="ft-controls">
          <button className="ft-btn ft-btn--ghost" onClick={skip} title="Skip phase">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 2l7 6-7 6V2z"/><line x1="13" y1="2" x2="13" y2="14"/>
            </svg>
          </button>
          {running ? (
            <button className="ft-btn ft-btn--primary ft-btn--lg" onClick={() => setRunning(false)}>Pause</button>
          ) : (
            <button className="ft-btn ft-btn--primary ft-btn--lg" onClick={() => setRunning(true)}>
              {timeLeft === totalT ? "Start" : "Resume"}
            </button>
          )}
          <button className="ft-btn ft-btn--ghost" onClick={reset} title="Reset">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 8a6 6 0 1 0 1-3.5"/><path d="M2 2v4h4"/>
            </svg>
          </button>
        </div>

        <div className="ft-session-count">{sessions} session{sessions !== 1 ? "s" : ""} completed</div>
      </div>

      {/* Settings toggle */}
      <button className="ft-settings-toggle" onClick={() => setShowCfg(s => !s)}>
        <svg width="13" height="13" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="9" r="2.5"/>
          <path d="M9 1v2M9 15v2M1 9h2M15 9h2M3.2 3.2l1.4 1.4M13.4 13.4l1.4 1.4M3.2 14.8l1.4-1.4M13.4 4.6l1.4-1.4"/>
        </svg>
        {showCfg ? "Hide settings" : "Customize intervals"}
      </button>

      {showCfg && (
        <div className="ft-settings">
          {[
            { key: "work",        label: "Work (min)",       min: 1,  max: 90 },
            { key: "shortBreak",  label: "Short break (min)",min: 1,  max: 30 },
            { key: "longBreak",   label: "Long break (min)", min: 1,  max: 60 },
            { key: "rounds",      label: "Sessions / cycle", min: 2,  max: 10 },
          ].map(f => (
            <div key={f.key} className="ft-setting-field">
              <label className="ft-setting-label">{f.label}</label>
              <input type="number" className="ft-setting-input"
                value={cfg[f.key]} min={f.min} max={f.max}
                onChange={e => updateCfg(f.key, e.target.value)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Countdown Timer ──────────────────────────────────────────────────────────

function CountdownTimer() {
  const [inputH,   setInputH]   = useState("");
  const [inputM,   setInputM]   = useState("");
  const [inputS,   setInputS]   = useState("");
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalT,   setTotalT]   = useState(0);
  const [running,  setRunning]  = useState(false);
  const [started,  setStarted]  = useState(false);
  const [done,     setDone]     = useState(false);

  const totalInput = (parseInt(inputH) || 0) * 3600
                   + (parseInt(inputM) || 0) * 60
                   + (parseInt(inputS) || 0);

  // Tick
  useEffect(() => {
    if (!running || timeLeft <= 0) return;
    const id = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(id);
  }, [running, timeLeft]);

  // Done
  useEffect(() => {
    if (!running || timeLeft !== 0) return;
    setRunning(false);
    setDone(true);
    playDone();
  }, [running, timeLeft]);

  function handleStart() {
    if (totalInput <= 0) return;
    setTimeLeft(totalInput);
    setTotalT(totalInput);
    setRunning(true);
    setStarted(true);
    setDone(false);
  }

  function handleReset() {
    setRunning(false);
    setStarted(false);
    setDone(false);
    setTimeLeft(0);
    setTotalT(0);
    setInputH(""); setInputM(""); setInputS("");
  }

  const progress = totalT > 0 ? timeLeft / totalT : 0;

  return (
    <div className="ft-tool">
      <div className={`ft-display-card${done ? " ft-display-card--done" : ""}`}>

        {!started ? (
          /* ── Input mode ── */
          <div className="ft-timer-setup">
            <div className="ft-time-inputs">
              {[
                { label: "HH", val: inputH, set: setInputH, max: 99  },
                { label: "MM", val: inputM, set: setInputM, max: 59  },
                { label: "SS", val: inputS, set: setInputS, max: 59  },
              ].map((f, i) => (
                <div key={f.label} className="ft-time-part">
                  {i > 0 && <span className="ft-time-sep">:</span>}
                  <div className="ft-time-part-inner">
                    <input type="number" className="ft-time-input"
                      value={f.val} placeholder="00"
                      min="0" max={f.max}
                      onChange={e => f.set(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter" && totalInput > 0) handleStart(); }}
                    />
                    <span className="ft-time-input-label">{f.label}</span>
                  </div>
                </div>
              ))}
            </div>
            <button className="ft-btn ft-btn--primary ft-btn--lg"
              onClick={handleStart} disabled={totalInput <= 0}>
              Start Timer
            </button>
          </div>
        ) : done ? (
          /* ── Done state ── */
          <div className="ft-timer-done">
            <div className="ft-done-icon">
              <svg width="52" height="52" viewBox="0 0 52 52" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="26" cy="26" r="22"/>
                <path d="M16 26l7 7 13-13"/>
              </svg>
            </div>
            <div className="ft-done-label">Time's up!</div>
            <button className="ft-btn ft-btn--primary" onClick={handleReset}>Set New Timer</button>
          </div>
        ) : (
          /* ── Running/paused mode ── */
          <>
            <div className={`ft-time ft-time--lg${done ? " ft-done-pulse" : ""}`}>
              {fmtCD(timeLeft)}
            </div>

            {/* Progress bar */}
            <div className="ft-progress-bar">
              <div className="ft-progress-fill" style={{ width: `${progress * 100}%` }} />
            </div>

            <div className="ft-controls">
              {running ? (
                <button className="ft-btn ft-btn--stop ft-btn--lg" onClick={() => setRunning(false)}>Pause</button>
              ) : (
                <button className="ft-btn ft-btn--primary ft-btn--lg" onClick={() => setRunning(true)}>Resume</button>
              )}
              <button className="ft-btn ft-btn--ghost" onClick={handleReset}>Reset</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const TABS = [
  { key: "stopwatch", label: "Stopwatch", Icon: IcoStopwatch },
  { key: "pomodoro",  label: "Pomodoro",  Icon: IcoPomodoro  },
  { key: "timer",     label: "Timer",     Icon: IcoTimer     },
];

export default function FocusTools() {
  const [tab, setTab] = useState("stopwatch");

  return (
    <div>
      <div className="ws-page-header">
        <div>
          <div className="ws-page-eyebrow">Productivity</div>
          <h1 className="ws-page-title">Focus Tools</h1>
        </div>
      </div>

      {/* Tab bar */}
      <div className="ft-tabs">
        {TABS.map(t => (
          <button key={t.key}
            className={`ft-tab${tab === t.key ? " ft-tab--active" : ""}`}
            onClick={() => setTab(t.key)}>
            <t.Icon />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "stopwatch" && <Stopwatch />}
      {tab === "pomodoro"  && <Pomodoro  />}
      {tab === "timer"     && <CountdownTimer />}
    </div>
  );
}
