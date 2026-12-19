'use client';

import { useState, useMemo, Suspense, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, Html } from '@react-three/drei';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { tokenizeTranscript } from '@/utils/translator';
import SignModel from './SignModel';
import { Mic, MicOff, RotateCcw, Zap, Brain } from 'lucide-react';

export default function Dashboard() {
  const [mounted, setMounted] = useState(false);
  const { isListening, isTransitioning, transcript, error, startListening, stopListening, setTranscript } = useSpeechRecognition();
  const [playSpeed, setPlaySpeed] = useState(1);
  const [activeTokenIndex, setActiveTokenIndex] = useState(-1);
  const [aiTokens, setAiTokens] = useState<string[]>([]);
  const [isTranslating, setIsTranslating] = useState(false);
  const lastTranslatedRef = useRef('');

  // ── Alphabet player state ─────────────────────────────────────────────────
  const [currentAlphaLetter, setCurrentAlphaLetter] = useState<string | null>(null);
  const [alphaProgress, setAlphaProgress] = useState({ current: 0, total: 0 });
  const alphaQueueRef = useRef<string[]>([]);
  const alphaIdxRef = useRef(-1);
  const alphaPlayingRef = useRef(false);
  const alphaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevAlphaLenRef = useRef(0);

  useEffect(() => { setMounted(true); }, []);

  const tokens = useMemo(() => tokenizeTranscript(transcript), [transcript]);

  // ── Claude translation: fires when transcript changes ──────────────────
  useEffect(() => {
    if (!transcript.trim() || transcript === lastTranslatedRef.current) return;
    const timer = setTimeout(async () => {
      lastTranslatedRef.current = transcript;
      setIsTranslating(true);
      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: transcript }),
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data.tokens)) {
          setAiTokens(data.tokens);
        } else {
          setAiTokens([]); // fall back to the local tokenizer
        }
      } catch {
        setAiTokens([]); // fall back to the local tokenizer
      } finally {
        setIsTranslating(false);
      }
    }, 800); // debounce 800ms after last speech input
    return () => clearTimeout(timer);
  }, [transcript]);

  // Use AI tokens if available, else local tokenizer
  const activeTokens = aiTokens.length > 0 ? aiTokens : tokens;

  // Split tokens into alphabet letters and word tokens
  const alphabetLetters = useMemo(
    () => activeTokens.filter(t => t.length === 1 && /[A-Z]/.test(t)),
    [activeTokens]
  );
  const wordTokens = useMemo(
    () => activeTokens.filter(t => !(t.length === 1 && /[A-Z]/.test(t))),
    [activeTokens]
  );
  // Position of each word token inside activeTokens, so the avatar's index maps to the right chip
  const wordTokenPositions = useMemo(
    () => activeTokens.flatMap((t, i) => (t.length === 1 && /[A-Z]/.test(t) ? [] : [i])),
    [activeTokens]
  );
  const highlightedTokenIndex = activeTokenIndex >= 0 ? wordTokenPositions[activeTokenIndex] ?? -1 : -1;

  const msPerLetter = Math.round(900 / playSpeed);

  const playNextLetter = useCallback(() => {
    const next = alphaIdxRef.current + 1;
    if (next < alphaQueueRef.current.length) {
      alphaIdxRef.current = next;
      const letter = alphaQueueRef.current[next];
      setCurrentAlphaLetter(letter);
      setAlphaProgress({ current: next + 1, total: alphaQueueRef.current.length });
      alphaTimerRef.current = setTimeout(playNextLetter, msPerLetter);
    } else {
      alphaPlayingRef.current = false;
      setCurrentAlphaLetter(null);
      setAlphaProgress({ current: 0, total: 0 });
    }
  }, [msPerLetter]);

  useEffect(() => {
    if (alphabetLetters.length > prevAlphaLenRef.current) {
      const newLetters = alphabetLetters.slice(prevAlphaLenRef.current);
      alphaQueueRef.current = [...alphaQueueRef.current, ...newLetters];
      prevAlphaLenRef.current = alphabetLetters.length;
      if (!alphaPlayingRef.current) {
        alphaPlayingRef.current = true;
        setTimeout(playNextLetter, 0);
      }
    } else if (alphabetLetters.length === 0) {
      if (alphaTimerRef.current) clearTimeout(alphaTimerRef.current);
      alphaQueueRef.current = [];
      alphaIdxRef.current = -1;
      prevAlphaLenRef.current = 0;
      alphaPlayingRef.current = false;
      setCurrentAlphaLetter(null);
      setAlphaProgress({ current: 0, total: 0 });
    }
  }, [alphabetLetters, playNextLetter]);

  useEffect(() => () => { if (alphaTimerRef.current) clearTimeout(alphaTimerRef.current); }, []);

  const getSpritePos = (letter: string) => {
    const idx = letter.charCodeAt(0) - 65;
    if (idx < 0 || idx > 25) return '0% 0%';
    const col = idx % 7;
    const row = Math.floor(idx / 7);
    return `${col === 0 ? 0 : (col / 6) * 100}% ${row === 0 ? 0 : (row / 3) * 100}%`;
  };

  const handleReset = () => {
    setTranscript('');
    setActiveTokenIndex(-1);
    setAiTokens([]);
    lastTranslatedRef.current = '';
    setCurrentAlphaLetter(null);
    setAlphaProgress({ current: 0, total: 0 });
    alphaQueueRef.current = [];
    alphaIdxRef.current = -1;
    prevAlphaLenRef.current = 0;
    alphaPlayingRef.current = false;
    if (alphaTimerRef.current) clearTimeout(alphaTimerRef.current);
  };

  return (
    <div className="dashboard">
      <header>
        <div className="logo">
          <Zap size={24} className="icon-pulse" />
          <h1>V<span>Creation</span></h1>
        </div>
        <div className="status">
          {isTransitioning ? (
            <span className="offline-indicator">...</span>
          ) : isListening ? (
            <span className="live-indicator">LIVE</span>
          ) : (
            <span className="offline-indicator">STANDBY</span>
          )}
        </div>
      </header>

      <main>
        <div className="viewer-container">
          {mounted && (
            <Canvas shadows camera={{ position: [0, 1.5, 5], fov: 35 }}>
              <ambientLight intensity={1.5} />
              <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} castShadow />
              <Suspense fallback={<Html center><div className="loading-spinner">Initializing Realistic Avatar...</div></Html>}>
                <SignModel
                  tokens={wordTokens}
                  playSpeed={playSpeed}
                  onTokenFinished={(idx) => setActiveTokenIndex(idx)}
                />
              </Suspense>
              <OrbitControls enablePan={false} minDistance={2} maxDistance={10} target={[0, 1.2, 0]} />
              <Environment preset="city" />
              <ContactShadows position={[0, -2, 0]} opacity={0.4} scale={10} blur={2.4} far={4.5} />
            </Canvas>
          )}

          {/* ASL overlay — rendered AFTER Canvas to sit above WebGL layer */}
          {currentAlphaLetter && (
            <div style={{
              position: 'absolute', inset: 0, zIndex: 50,
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: '1.5rem',
              background: 'rgba(5,5,18,0.92)'
            }}>
              <div style={{
                width: 280, height: 280,
                backgroundImage: "url('/asl-alphabet.png')",
                backgroundSize: '700% 400%',
                backgroundPosition: getSpritePos(currentAlphaLetter),
                borderRadius: 22,
                border: '3px solid #3b82f6',
                boxShadow: '0 0 60px rgba(59,130,246,0.5)'
              }} />
              <div style={{ fontSize: '6rem', fontWeight: 900, color: '#fff', lineHeight: 1,
                textShadow: '0 0 40px rgba(59,130,246,0.9)' }}>
                {currentAlphaLetter}
              </div>
              <div style={{ fontSize: '0.9rem', color: '#3b82f6',
                background: 'rgba(59,130,246,0.12)', padding: '0.3rem 1rem',
                borderRadius: 99, border: '1px solid rgba(59,130,246,0.2)' }}>
                {alphaProgress.current} / {alphaProgress.total}
              </div>
            </div>
          )}
        </div>

        <div className="controls-panel">
          <div className="input-methods">
            <div className="transcript-box">
              <div className="transcript-content">
                {transcript || "Start speaking or type below..."}
              </div>
            </div>

            <div className="manual-input">
              <input
                type="text"
                placeholder="Type a phrase to translate... (e.g. hello i go college)"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setTranscript((e.target as HTMLInputElement).value);
                    (e.target as HTMLInputElement).value = '';
                  }
                }}
              />
            </div>
          </div>

          <div className="tokens-view">
            {isTranslating && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#7aa2f7', fontSize: '0.8rem' }}>
                <Brain size={14} style={{ animation: 'pulse 1s infinite' }} />
                Claude is translating...
              </div>
            )}
            {activeTokens.map((token, i) => (
              <span key={i} className={`token ${i === highlightedTokenIndex ? 'active' : ''}`}>
                {token}
              </span>
            ))}
          </div>

          <div className="actions">
            <button
              className={`mic-btn ${isListening ? 'listening' : ''} ${isTransitioning ? 'disabled' : ''}`}
              onClick={isListening ? stopListening : startListening}
              disabled={isTransitioning}
            >
              {isTransitioning ? (
                <RotateCcw size={24} className="animate-spin" />
              ) : isListening ? (
                <MicOff size={24} />
              ) : (
                <Mic size={24} />
              )}
              {isTransitioning ? 'Wait' : isListening ? 'Stop' : 'Start'}
            </button>

            <button className="reset-btn" onClick={handleReset}>
              <RotateCcw size={20} />
            </button>

            <div className="speed-control">
              <label>Speed: {playSpeed}x</label>
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.1"
                value={playSpeed}
                onChange={(e) => setPlaySpeed(parseFloat(e.target.value))}
              />
            </div>
          </div>

          {error && <div className="error-message">{error}</div>}
        </div>
      </main>

      <style jsx>{`
        .dashboard {
          height: 100vh;
          display: flex;
          flex-direction: column;
          background: #0a0a0c;
          color: #fff;
          font-family: 'Inter', sans-serif;
        }

        header {
          padding: 1rem 2rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid #222;
        }

        .logo {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-weight: 800;
          font-size: 1.5rem;
          letter-spacing: -0.5px;
        }

        .logo span { color: #3b82f6; }

        .icon-pulse {
          color: #3b82f6;
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0%   { transform: scale(1); opacity: 1; }
          50%  { transform: scale(1.1); opacity: 0.7; }
          100% { transform: scale(1); opacity: 1; }
        }

        main {
          flex: 1;
          display: grid;
          grid-template-columns: 1fr 400px;
          overflow: hidden;
        }

        .viewer-container {
          background: radial-gradient(circle at center, #1a1a2e 0%, #0a0a0c 100%);
          position: relative;
        }

        .controls-panel {
          background: #111114;
          border-left: 1px solid #222;
          display: flex;
          flex-direction: column;
          padding: 1.5rem;
          gap: 1.5rem;
        }

        .transcript-box {
          background: #000;
          padding: 1rem;
          border-radius: 12px;
          height: 120px;
          border: 1px solid #333;
          overflow-y: auto;
        }

        .transcript-content {
          font-size: 0.9rem;
          line-height: 1.6;
          color: #888;
        }

        .tokens-view {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          min-height: 100px;
        }

        .token {
          padding: 0.4rem 0.8rem;
          background: #222;
          border-radius: 6px;
          font-size: 0.75rem;
          font-weight: 600;
          letter-spacing: 0.5px;
          transition: all 0.3s ease;
          border: 1px solid transparent;
        }

        .token.active {
          background: #3b82f633;
          border-color: #3b82f6;
          color: #3b82f6;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(59, 130, 246, 0.2);
        }

        .actions {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-top: auto;
        }

        .mic-btn {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
          padding: 1rem;
          border-radius: 12px;
          border: none;
          background: #3b82f6;
          color: #fff;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .mic-btn.listening {
          background: #ef4444;
          animation: glow 1.5s infinite;
        }

        .mic-btn.disabled {
          background: #444;
          cursor: not-allowed;
          opacity: 0.7;
        }

        .animate-spin { animation: spin 1s linear infinite; }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }

        @keyframes glow {
          0%   { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
          70%  { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }

        .reset-btn {
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          border: 1px solid #333;
          background: #1a1a1e;
          color: #888;
          cursor: pointer;
          transition: all 0.2s;
        }

        .reset-btn:hover { color: #fff; border-color: #555; }

        .speed-control {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .speed-control label { font-size: 0.8rem; color: #888; }

        input[type="range"] { width: 100%; accent-color: #3b82f6; }

        .error-message {
          font-size: 0.8rem;
          color: #ef4444;
          background: #ef444411;
          padding: 0.75rem;
          border-radius: 8px;
          border: 1px solid #ef444433;
        }

        .live-indicator {
          background: #ef4444;
          padding: 0.25rem 0.5rem;
          border-radius: 4px;
          font-size: 0.7rem;
          font-weight: 800;
        }

        .offline-indicator {
          background: #333;
          padding: 0.25rem 0.5rem;
          border-radius: 4px;
          font-size: 0.7rem;
          font-weight: 800;
          color: #888;
        }

        .loading-spinner {
          color: #fff;
          font-size: 1rem;
          font-weight: 600;
          background: rgba(0,0,0,0.5);
          padding: 1rem 2rem;
          border-radius: 99px;
          backdrop-filter: blur(4px);
        }

        .input-methods {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .manual-input input {
          width: 100%;
          padding: 0.8rem 1rem;
          background: #1a1a1e;
          border: 1px solid #333;
          border-radius: 8px;
          color: #fff;
          font-size: 0.9rem;
          outline: none;
          transition: border-color 0.2s;
        }

        .manual-input input:focus { border-color: #3b82f6; }
      `}</style>
    </div>
  );
}
