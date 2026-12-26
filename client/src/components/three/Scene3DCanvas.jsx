import React, { Component, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';

let cachedWebGL = null;

export function hasWebGLSupport() {
  if (cachedWebGL !== null) return cachedWebGL;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    cachedWebGL = Boolean(gl);
    if (gl && typeof gl.getExtension === 'function') {
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  } catch {
    cachedWebGL = false;
  }
  return cachedWebGL;
}

let sharedMotionMq = null;
function getMotionMediaQuery() {
  if (typeof window === 'undefined' || !window.matchMedia) return null;
  if (!sharedMotionMq) {
    sharedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  }
  return sharedMotionMq;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => Boolean(getMotionMediaQuery()?.matches));

  useEffect(() => {
    const mq = getMotionMediaQuery();
    if (!mq) return;
    setReduced(mq.matches);
    const onChange = (e) => setReduced(e.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else if (mq.removeListener) mq.removeListener(onChange);
    };
  }, []);

  return reduced;
}

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function Scene3DCanvas({
  ariaLabel,
  caption = '',
  cameraPosition = [0, 2.3, 4.4],
  fov = 38,
  sizeClass = '',
  stillFallback,
  forceStill = false,
  children,
}) {
  const reducedMotion = useReducedMotion();
  const [webglOk, setWebglOk] = useState(() => hasWebGLSupport());

  const showStill = forceStill || !webglOk;

  return (
    <div
      className={`scene-stage${sizeClass ? ` ${sizeClass}` : ''}`}
      role="img"
      aria-label={ariaLabel}
    >
      {showStill ? (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 12,
          }}
        >
          {stillFallback}
        </div>
      ) : (
        <WebGLErrorBoundary fallback={stillFallback}>
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: cameraPosition, fov }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', () => setWebglOk(false));
            }}
          >
            <color attach="background" args={['#FFFDF5']} />
            <ambientLight intensity={0.82} color="#FFFDF5" />
            <directionalLight
              position={[4.5, 7, 5]}
              intensity={1.35}
              color="#FFF9EC"
              castShadow
              shadow-mapSize-width={512}
              shadow-mapSize-height={512}
            />
            <directionalLight position={[-4, 3, -3]} intensity={0.45} color="#DCECE3" />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.95, 0]} receiveShadow>
              <planeGeometry args={[14, 14]} />
              <shadowMaterial transparent opacity={0.14} />
            </mesh>
            {typeof children === 'function' ? children({ reducedMotion }) : children}
          </Canvas>
        </WebGLErrorBoundary>
      )}
      {(caption || reducedMotion) && (
        <span className="scene-caption">
          {caption}
          {reducedMotion ? (caption ? ' · Still mode' : 'Still mode (reduced motion)') : ''}
        </span>
      )}
    </div>
  );
}
