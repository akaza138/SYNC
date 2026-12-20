'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';

/* ── White-material avatar ───────────────────────────────────────── */
function WhiteAvatar() {
  const { scene, animations } = useGLTF(
    'https://s3-us-west-2.amazonaws.com/s.cdpn.io/1376484/stacy_lightweight.glb'
  );
  const { actions } = useAnimations(animations, scene);

  useEffect(() => {
    // Paint every mesh white / light clay
    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.material = new THREE.MeshStandardMaterial({
          color: new THREE.Color('#e8e8e8'),
          roughness: 0.55,
          metalness: 0.0,
        });
      }
    });
    // Play idle animation if available
    const idle = actions['idle'] ?? actions[Object.keys(actions)[0]!];
    if (idle) idle.reset().fadeIn(0.4).play();
  }, [scene, actions]);

  return <primitive object={scene} />;
}

/* ── Camera auto-fit helper ──────────────────────────────────────── */
function CameraSetup() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 1.0, 7);
    camera.lookAt(0, 0.5, 0);
  }, [camera]);
  return null;
}

/* ── Main page ───────────────────────────────────────────────────── */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        router.push('/');
        router.refresh();
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Invalid email or password.');
    } catch {
      setError('Could not reach the server. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        background: 'radial-gradient(ellipse 80% 60% at 20% 50%, #0a1628 0%, #030307 70%)',
        color: '#fff',
        overflow: 'hidden',
        fontFamily: "'Inter', sans-serif",
        position: 'relative',
      }}
    >
      {/* Subtle blue ambient glow behind left panel */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '25%',
          transform: 'translate(-50%, -50%)',
          width: 700,
          height: 700,
          background: 'radial-gradient(circle, rgba(59,130,246,0.12) 0%, transparent 70%)',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      {/* ── Left: 3-D Avatar ─────────────────────────────────────── */}
      <div
        style={{
          flex: '0 0 50%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Floor spotlight glow (CSS-only) */}
        <div
          style={{
            position: 'absolute',
            bottom: '18%',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 320,
            height: 60,
            background: 'radial-gradient(ellipse, rgba(100,160,255,0.18) 0%, transparent 70%)',
            filter: 'blur(12px)',
            borderRadius: '50%',
            pointerEvents: 'none',
          }}
        />

        <Canvas
          style={{ width: '100%', height: '100vh' }}
          camera={{ position: [0, 1, 7], fov: 42 }}
          gl={{ antialias: true, alpha: true }}
        >
          <CameraSetup />

          {/* Lighting */}
          <ambientLight intensity={0.25} color="#c8d8f0" />
          {/* Key: top-down cool spot */}
          <spotLight
            position={[0, 7, 2]}
            angle={0.55}
            penumbra={0.9}
            intensity={6}
            color="#b8d4ff"
            castShadow={false}
          />
          {/* Soft blue fill from front-left */}
          <pointLight position={[-3, 3, 5]} intensity={0.6} color="#7eb8ff" />
          {/* Warm back-rim for depth */}
          <pointLight position={[2, 5, -3]} intensity={0.3} color="#ffffff" />

          <group position={[0, -1.0, 0]} scale={1.0}>
            <WhiteAvatar />
          </group>

          {/* Ground contact shadow */}
          <ContactShadows
            position={[0, -1.02, 0]}
            opacity={0.7}
            scale={7}
            blur={2}
            far={3}
            color="#000010"
          />
        </Canvas>
      </div>

      {/* ── Right: Login card ────────────────────────────────────── */}
      <div
        style={{
          flex: '0 0 50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          zIndex: 10,
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 440,
            background: 'rgba(10,12,20,0.75)',
            backdropFilter: 'blur(32px)',
            WebkitBackdropFilter: 'blur(32px)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 28,
            padding: '44px 40px',
            boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
          }}
        >
          {/* Logo */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 32 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
              {/* Zap icon */}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: '-0.5px', lineHeight: 1 }}>
                <span style={{ color: '#fff' }}>V</span>
                <span style={{ color: '#3b82f6' }}>Creation</span>
              </h1>
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700, color: 'rgba(255,255,255,0.92)' }}>
              Welcome Back
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#6b7280' }}>Please sign in to your account.</p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Email field */}
            <div style={{ position: 'relative' }}>
              <span
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 16,
                  transform: 'translateY(-50%)',
                  display: 'flex',
                  alignItems: 'center',
                  pointerEvents: 'none',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </span>
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{
                  width: '100%',
                  height: 52,
                  background: 'rgba(0,0,0,0.35)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 16,
                  paddingLeft: 48,
                  paddingRight: 16,
                  fontSize: 14,
                  color: '#fff',
                  outline: 'none',
                  boxSizing: 'border-box',
                  fontFamily: 'inherit',
                  fontWeight: 500,
                }}
                onFocus={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.22)'; e.target.style.background = 'rgba(0,0,0,0.55)'; }}
                onBlur={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.background = 'rgba(0,0,0,0.35)'; }}
              />
            </div>

            {/* Password field */}
            <div style={{ position: 'relative' }}>
              <span
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 16,
                  transform: 'translateY(-50%)',
                  display: 'flex',
                  alignItems: 'center',
                  pointerEvents: 'none',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{
                  width: '100%',
                  height: 52,
                  background: 'rgba(0,0,0,0.35)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 16,
                  paddingLeft: 48,
                  paddingRight: 64,
                  fontSize: 14,
                  color: '#fff',
                  outline: 'none',
                  boxSizing: 'border-box',
                  fontFamily: 'inherit',
                  fontWeight: 500,
                }}
                onFocus={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.22)'; e.target.style.background = 'rgba(0,0,0,0.55)'; }}
                onBlur={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.background = 'rgba(0,0,0,0.35)'; }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  top: '50%',
                  right: 16,
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#3b82f6',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  cursor: 'pointer',
                  padding: 0,
                  fontFamily: 'inherit',
                }}
              >
                {showPassword ? 'HIDE' : 'SHOW'}
              </button>
            </div>

            {/* Error message */}
            {error && (
              <p style={{ margin: 0, fontSize: 13, color: '#f87171', textAlign: 'center', padding: '4px 0' }}>
                {error}
              </p>
            )}

            {/* Forgot password */}
            <div style={{ textAlign: 'right', margin: '4px 0 8px' }}>
              <a href="#" style={{ fontSize: 13, color: '#6b7280', textDecoration: 'none' }}>
                Forgot password?
              </a>
            </div>

            {/* Sign In button */}
            <button
              type="submit"
              style={{
                width: '100%',
                height: 52,
                background: 'linear-gradient(180deg, #1a2a45 0%, #111b30 100%)',
                border: '1px solid rgba(59,130,246,0.25)',
                borderRadius: 16,
                color: '#fff',
                fontSize: 15,
                fontWeight: 600,
                cursor: 'pointer',
                position: 'relative',
                overflow: 'hidden',
                fontFamily: 'inherit',
                letterSpacing: '0.01em',
                boxShadow: '0 0 20px rgba(59,130,246,0.08)',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(59,130,246,0.5)';
                (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 30px rgba(59,130,246,0.18)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(59,130,246,0.25)';
                (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 20px rgba(59,130,246,0.08)';
              }}
            >
              {/* Top glint */}
              <span
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 1,
                  background: 'rgba(255,255,255,0.12)',
                }}
              />
              {/* Bottom blue line glow */}
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: '20%',
                  right: '20%',
                  height: 1,
                  background: 'linear-gradient(90deg, transparent, #3b82f6, transparent)',
                  filter: 'drop-shadow(0 0 6px #3b82f6)',
                }}
              />
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83">
                      <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.8s" repeatCount="indefinite" />
                    </path>
                  </svg>
                  Signing in...
                </span>
              ) : 'Sign In'}
            </button>
          </form>

          {/* Sign up link */}
          <p style={{ textAlign: 'center', marginTop: 28, fontSize: 13, color: '#6b7280' }}>
            Don&apos;t have an account?{' '}
            <a href="#" style={{ color: '#3b82f6', fontWeight: 600, textDecoration: 'none' }}>
              Sign Up
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
