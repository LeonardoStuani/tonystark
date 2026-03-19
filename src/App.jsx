import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Points, PointMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { Hands } from '@mediapipe/hands';
import './App.css';

const COUNT = 15000;

const generateShape = (shape) => {
  const pos = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    let x, y, z;
    if (shape === 'SATURNO') {
      if (i < COUNT * 0.6) { // Sphere
        const phi = Math.acos(2 * Math.random() - 1);
        const theta = Math.random() * Math.PI * 2;
        x = 2.5 * Math.sin(phi) * Math.cos(theta);
        y = 2.5 * Math.sin(phi) * Math.sin(theta);
        z = 2.5 * Math.cos(phi);
      } else { // Ring
        const angle = Math.random() * Math.PI * 2;
        const r = 3.5 + Math.random() * 1.5;
        x = Math.cos(angle) * r;
        y = Math.sin(angle) * r * 0.2;
        z = Math.sin(angle) * r;
      }
    } else if (shape === 'CORAÇÃO') {
      const t = Math.random() * Math.PI * 2;
      x = 0.2 * (16 * Math.pow(Math.sin(t), 3));
      y = 0.2 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      z = (Math.random() - 0.5) * 1.5;
    } else if (shape === 'HUMANO') {
      const p = Math.random();
      if (p < 0.15) { // Head
        const phi = Math.acos(2 * Math.random() - 1);
        const theta = Math.random() * Math.PI * 2;
        x = 0.6 * Math.sin(phi) * Math.cos(theta);
        y = 3.0 + 0.6 * Math.cos(phi);
        z = 0.5 * Math.sin(phi) * Math.sin(theta);
      } else if (p < 0.50) { // Torso
        const h = Math.random() * 2.8; 
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.8;
        x = Math.cos(angle) * r;
        y = 0.2 + h;
        z = Math.sin(angle) * r * 0.5;
      } else if (p < 0.625) { // Left Arm
        const h = Math.random() * 2.2;
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.25;
        x = -1.0 - h * 0.2 + Math.cos(angle) * r;
        y = 2.6 - h;
        z = Math.sin(angle) * r;
      } else if (p < 0.75) { // Right Arm
        const h = Math.random() * 2.2;
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.25;
        x = 1.0 + h * 0.2 + Math.cos(angle) * r;
        y = 2.6 - h;
        z = Math.sin(angle) * r;
      } else if (p < 0.875) { // Left Leg
        const h = Math.random() * 2.8;
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.28;
        x = -0.4 + Math.cos(angle) * r;
        y = 0.2 - h;
        z = Math.sin(angle) * r;
      } else { // Right Leg
        const h = Math.random() * 2.8;
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.28;
        x = 0.4 + Math.cos(angle) * r;
        y = 0.2 - h;
        z = Math.sin(angle) * r;
      }
    } else { // ESFERA
      const phi = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      x = 3.5 * Math.sin(phi) * Math.cos(theta);
      y = 3.5 * Math.sin(phi) * Math.sin(theta);
      z = 3.5 * Math.cos(phi);
    }
    pos[i3] = x; pos[i3+1] = y; pos[i3+2] = z;
  }
  return pos;
};

// Component for smooth camera control
function CameraController({ targetZoom }) {
  const { camera } = useThree();
  
  useFrame(() => {
    // Smooth camera position change
    camera.position.z += (targetZoom - camera.position.z) * 0.1;
  });
  
  return null;
}

function Particles({ handPos, shape, rotationAngle, particleColor }) {
  const ref = useRef();
  const targetData = useMemo(() => generateShape(shape), [shape]);
  // Initialize positions from target shape so particles are visible immediately
  const initialPos = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      pos[i3] = targetData[i3];
      pos[i3 + 1] = targetData[i3 + 1];
      pos[i3 + 2] = targetData[i3 + 2];
    }
    return pos;
  }, [targetData]);

  useFrame((state) => {
    if (!ref.current) return;
    const geo = ref.current.geometry.attributes.position;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      let tx = targetData[i3];
      let ty = targetData[i3 + 1];
      let tz = targetData[i3 + 2];

      // Apply rotation to target positions
      if (rotationAngle !== 0) {
        const cos = Math.cos(rotationAngle);
        const sin = Math.sin(rotationAngle);
        const newX = tx * cos - tz * sin;
        const newZ = tx * sin + tz * cos;
        tx = newX;
        tz = newZ;
      }

      if (handPos && handPos.x !== undefined && handPos.y !== undefined) {
        // Convert MediaPipe coordinates (0-1) to Three.js coordinates
        // MediaPipe: x (0=left, 1=right), y (0=top, 1=bottom)
        // Three.js: x (left=-, right=+), y (bottom=-, top=+)
        const hx = (handPos.x - 0.5) * 15; // -7.5 to 7.5
        const hy = (0.5 - handPos.y) * 15; // flip Y: 7.5 to -7.5
        const hz = 0; // Hand is always on Z=0 plane
        
        // Calculate distance from particle to hand in 3D
        const dx = hx - geo.array[i3];
        const dy = hy - geo.array[i3 + 1];
        const dz = hz - geo.array[i3 + 2];
        const distance3D = Math.sqrt(dx * dx + dy * dy + dz * dz);
        
        // Interaction radius - increased for more noticeable effect
        const interactionRadius = 4.0;
        
        if (distance3D < interactionRadius) {
          // Repulsion force depends on distance
          const force = (interactionRadius - distance3D) / interactionRadius;
          const pushStrength = force * 1.2; // Increased force
          
          // Normalize direction
          const normalizedDx = distance3D > 0 ? dx / distance3D : 0;
          const normalizedDy = distance3D > 0 ? dy / distance3D : 0;
          const normalizedDz = distance3D > 0 ? dz / distance3D : 0;
          
          // Push particles away from hand
          tx += normalizedDx * pushStrength;
          ty += normalizedDy * pushStrength;
          tz += normalizedDz * pushStrength + Math.sin(time * 3 + i * 0.1) * 0.3;
        }
      }

      // Smooth following of the shape
      geo.array[i3] += (tx - geo.array[i3]) * 0.08;
      geo.array[i3 + 1] += (ty - geo.array[i3 + 1]) * 0.08;
      geo.array[i3 + 2] += (tz - geo.array[i3 + 2]) * 0.08;
    }
    geo.needsUpdate = true;
    // Automatic rotation slowed down, as it's now manually controlled
    ref.current.rotation.y += 0.0005;
  });

  return (
    <Points ref={ref} positions={initialPos} stride={3}>
      <PointMaterial 
        transparent 
        color={particleColor || "#ffdf7e"} 
        size={0.06} 
        sizeAttenuation={true}
        blending={THREE.AdditiveBlending} 
        depthWrite={false} 
      />
    </Points>
  );
}

export default function App() {
  const videoRef = useRef(null);
  const [handPos, setHandPos] = useState(null);
  const [shape, setShape] = useState('SATURNO');
  const [zoom, setZoom] = useState(15); // Initial camera distance
  const [rotationAngle, setRotationAngle] = useState(0); // Rotation angle
  const [particleColor, setParticleColor] = useState('#ffdf7e'); // Particle color
  const [cameraStatus, setCameraStatus] = useState('Inicializando...');
  const [handDetected, setHandDetected] = useState(false);
  const [showDebugVideo, setShowDebugVideo] = useState(false);
  const previousPinchDistance = useRef(null);
  const previousHandX = useRef(null);

  useEffect(() => {
    // Check for MediaPipe Camera Utils
    if (typeof window.Camera === 'undefined') {
      setCameraStatus('Erro: MediaPipe Camera Utils não carregado');
      console.error('MediaPipe Camera Utils não carregado. Verifique o index.html');
      return;
    }

    let hands;
    let camera;

    const initCamera = async () => {
      try {
        // Check camera availability
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('O navegador não suporta acesso à câmera');
        }

        setCameraStatus('Solicitando acesso à câmera...');
        
        // Check permissions
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: 640, 
            height: 480,
            facingMode: 'user'
          } 
        });
        stream.getTracks().forEach(track => track.stop());

        setCameraStatus('Inicializando MediaPipe...');

        hands = new Hands({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });
        
        hands.setOptions({ 
          maxNumHands: 1, 
          modelComplexity: 1, 
          minDetectionConfidence: 0.2, // Lowered threshold for more sensitive detection
          minTrackingConfidence: 0.2
        });
        
        hands.onResults(res => {
          // Check for results
          if (res && res.multiHandLandmarks && res.multiHandLandmarks.length > 0) {
            const landmarks = res.multiHandLandmarks[0];
            
            // Check that landmarks are valid
            if (landmarks && landmarks.length > 8) {
              const indexFinger = landmarks[8]; // Index finger
              
              // Check that coordinates are valid
              if (indexFinger && 
                  typeof indexFinger.x === 'number' && 
                  typeof indexFinger.y === 'number' &&
                  !isNaN(indexFinger.x) && 
                  !isNaN(indexFinger.y)) {
                
                setHandPos({ x: indexFinger.x, y: indexFinger.y });
                setHandDetected(true);
                setCameraStatus('Mão detectada ✓');
                
                // Detect pinch gesture (distance between index finger and thumb)
                if (landmarks.length > 4) {
                  const thumb = landmarks[4];
                  const index = landmarks[8];
                  
                  if (thumb && index && 
                      typeof thumb.x === 'number' && typeof thumb.y === 'number' &&
                      typeof index.x === 'number' && typeof index.y === 'number') {
                    
                    const pinchDistance = Math.sqrt(
                      Math.pow(thumb.x - index.x, 2) + 
                      Math.pow(thumb.y - index.y, 2)
                    );
                    
                    // If this is the first time or distance changed significantly
                    if (previousPinchDistance.current !== null) {
                      const delta = previousPinchDistance.current - pinchDistance;
                      // If fingers are closing - zoom in, if opening - zoom out
                      if (Math.abs(delta) > 0.015) {
                        setZoom(prev => {
                          const newZoom = prev + delta * 40; // Sensitivity multiplier
                          return Math.max(5, Math.min(30, newZoom)); // Limits: 5 to 30
                        });
                      }
                    }
                    previousPinchDistance.current = pinchDistance;
                  }
                }
                
                // Track hand movement left/right for rotation
                if (previousHandX.current !== null) {
                  const deltaX = indexFinger.x - previousHandX.current;
                  // If hand moves left/right, rotate the shape
                  if (Math.abs(deltaX) > 0.005) {
                    setRotationAngle(prev => {
                      const newAngle = prev + deltaX * 2; // Sensitivity multiplier
                      return newAngle; // No limits, can rotate infinitely
                    });
                  }
                }
                previousHandX.current = indexFinger.x;
              }
            }
          } else {
            // Hand not detected
            setHandPos(null);
            setHandDetected(false);
            setCameraStatus('Câmera ativa - mostre sua mão');
            previousPinchDistance.current = null;
            previousHandX.current = null;
          }
        });

        if (videoRef.current) {
          setCameraStatus('Iniciando câmera...');
          
          try {
            camera = new window.Camera(videoRef.current, {
              onFrame: async () => {
                try {
                  if (videoRef.current && 
                      videoRef.current.readyState === 4 && 
                      videoRef.current.videoWidth > 0 &&
                      videoRef.current.videoHeight > 0) {
                    await hands.send({ image: videoRef.current });
                  }
                } catch (err) {
                  console.error('Erro ao processar quadro:', err);
                }
              },
              width: 640, 
              height: 480
            });
            
            camera.start();
            setCameraStatus('Câmera conectada - mostre sua mão');
          } catch (err) {
            console.error('Erro ao iniciar a câmera:', err);
            setCameraStatus(`Erro ao iniciar a câmera: ${err.message}`);
          }
        }
      } catch (err) {
        console.error('Erro ao inicializar a câmera:', err);
        setCameraStatus(`Erro: ${err.message}`);
      }
    };

    initCamera();

    // Cleanup
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject;
        stream.getTracks().forEach(track => track.stop());
      }
      if (camera) {
        try {
          camera.stop();
        } catch (e) {
          console.error('Erro ao parar a câmera:', e);
        }
      }
    };
  }, []);

  // Mouse wheel handler for zoom
  const handleWheel = (e) => {
    e.preventDefault();
    setZoom(prev => {
      const delta = e.deltaY > 0 ? 1.5 : -1.5;
      const newZoom = prev + delta;
      return Math.max(5, Math.min(30, newZoom)); // Limits: 5 to 30
    });
  };

  return (
    <div 
      style={{ width: '100vw', height: '100vh', background: '#000', overflow: 'hidden' }}
      onWheel={handleWheel}
    >
      <video 
        ref={videoRef} 
        className="debug-video"
        style={{ 
          display: showDebugVideo ? 'block' : 'none',
          position: 'absolute',
          top: '20px',
          right: '20px',
          width: '200px',
          height: '150px',
          border: '2px solid #00ff00',
          borderRadius: '10px',
          zIndex: 1000
        }}
        autoPlay
        playsInline
        muted
      />
      
      <div className="controls-container" style={{ position: 'absolute', bottom: '60px', left: '50%', transform: 'translateX(-50%)', zIndex: 100, display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
        {['SATURNO', 'CORAÇÃO', 'HUMANO', 'ESFERA'].map(s => (
          <button key={s} onClick={() => setShape(s)} className="shape-button" style={{
            background: shape === s ? '#ffdf7e' : 'rgba(255,255,255,0.1)',
            color: shape === s ? '#000' : '#fff',
            border: 'none', padding: '10px 25px', borderRadius: '20px', cursor: 'pointer', fontWeight: 'bold', transition: '0.3s'
          }}>{s}</button>
        ))}
        
        {/* Zoom buttons */}
        <div className="zoom-controls" style={{ display: 'flex', gap: '5px', marginLeft: '20px' }}>
          <button 
            onClick={() => setZoom(prev => Math.max(5, prev - 2))}
            style={{
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: 'none',
              padding: '10px 15px',
              borderRadius: '20px',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '18px'
            }}
          >−</button>
          <button 
            onClick={() => setZoom(prev => Math.min(30, prev + 2))}
            style={{
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: 'none',
              padding: '10px 15px',
              borderRadius: '20px',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '18px'
            }}
          >+</button>
        </div>
        
        {/* Rotation buttons */}
        <div className="rotation-controls" style={{ display: 'flex', gap: '5px', marginLeft: '20px' }}>
          <button 
            onClick={() => setRotationAngle(prev => prev - 0.2)}
            style={{
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: 'none',
              padding: '10px 15px',
              borderRadius: '20px',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '18px'
            }}
            title="Girar para a esquerda"
          >↶</button>
          <button 
            onClick={() => setRotationAngle(prev => prev + 0.2)}
            style={{
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: 'none',
              padding: '10px 15px',
              borderRadius: '20px',
              cursor: 'pointer',
              fontWeight: 'bold',
              fontSize: '18px'
            }}
            title="Girar para a direita"
          >↷</button>
        </div>
        
        {/* Color Palette */}
        <div className="color-controls" style={{ display: 'flex', gap: '8px', marginLeft: '20px' }}>
          {['#ffdf7e', '#00ff00', '#00d4ff', '#ff0055', '#bb00ff', '#ffffff'].map(c => (
            <button 
              key={c}
              onClick={() => setParticleColor(c)}
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                background: c,
                border: particleColor === c ? '3px solid #fff' : '2px solid rgba(255,255,255,0.2)',
                cursor: 'pointer',
                boxShadow: particleColor === c ? `0 0 10px ${c}` : 'none',
                transition: '0.2s',
                padding: 0
              }}
              title="Escolher cor"
            />
          ))}
        </div>
      </div>

      <Canvas camera={{ position: [0, 0, zoom], fov: 50 }}>
        <CameraController targetZoom={zoom} />
        <Particles handPos={handPos} shape={shape} rotationAngle={rotationAngle} particleColor={particleColor} />
      </Canvas>
      
      {/* Visual indicator of hand position for debugging */}
      {handPos && handPos.x !== undefined && (
        <div style={{
          position: 'absolute',
          left: `${handPos.x * 100}%`,
          top: `${handPos.y * 100}%`,
          width: '20px',
          height: '20px',
          borderRadius: '50%',
          background: 'rgba(0, 255, 0, 0.5)',
          border: '2px solid #00ff00',
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
          zIndex: 1000,
          transition: 'all 0.1s'
        }} />
      )}
      
      {/* Status and hints */}
      <div className="status-panel" style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        color: 'rgba(255,255,255,0.9)',
        fontSize: '12px',
        fontFamily: 'sans-serif',
        background: 'rgba(0,0,0,0.7)',
        padding: '15px',
        borderRadius: '10px',
        border: handDetected ? '2px solid #00ff00' : '2px solid rgba(255,255,255,0.3)',
        maxWidth: '300px'
      }}>
        <div style={{ 
          marginBottom: '10px',
          color: handDetected ? '#00ff00' : '#ff6b6b',
          fontWeight: 'bold',
          fontSize: '14px'
        }}>
          {handDetected ? '✓ ' : '○ '} {cameraStatus}
        </div>
        {handPos && handPos.x !== undefined && (
          <div style={{ marginBottom: '5px', fontSize: '11px', color: '#00ff00' }}>
            Coordenadas: X: {handPos.x.toFixed(3)}, Y: {handPos.y.toFixed(3)}
          </div>
        )}
        {handDetected && (
          <div style={{ 
            marginTop: '10px', 
            padding: '8px', 
            background: 'rgba(0,255,0,0.2)', 
            borderRadius: '5px',
            fontSize: '11px'
          }}>
            <div style={{ color: '#00ff00', fontWeight: 'bold', marginBottom: '5px' }}>
              Mão detectada! Mova sua mão para interagir
            </div>
          </div>
        )}
        <div style={{ marginTop: '10px', fontSize: '11px', opacity: 0.8 }}>
          <div>• Roda do mouse ou botões +/- para zoom</div>
          <div>• Junte o polegar e o indicador para aproximar</div>
          <div>• Afaste os dedos para afastar</div>
          <div>• Mova a mão para a esquerda/direita para girar</div>
          <div>• Botões ↶ ↷ para rotação precisa</div>
          <div style={{ marginTop: '10px' }}>
            <button
              onClick={() => setShowDebugVideo(!showDebugVideo)}
              style={{
                background: showDebugVideo ? 'rgba(0,255,0,0.3)' : 'rgba(255,255,255,0.1)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.3)',
                padding: '5px 10px',
                borderRadius: '5px',
                cursor: 'pointer',
                fontSize: '10px'
              }}
            >
              {showDebugVideo ? 'Ocultar vídeo' : 'Mostrar vídeo da câmera'}
            </button>
          </div>
        </div>
      </div>

      {/* Footer with logo and link */}
      <div className="footer" style={{
        position: 'absolute',
        bottom: '10px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        opacity: 0.7,
        transition: 'opacity 0.3s'
      }}
      onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
      onMouseLeave={(e) => e.currentTarget.style.opacity = '0.7'}
      >
        <a 
          href="https://github.com/LeonardoStuani" 
          target="_blank" 
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textDecoration: 'none',
            color: 'rgba(255,255,255,0.8)',
            fontSize: '12px',
            fontFamily: 'sans-serif'
          }}
        >
          Criado por
          <img 
            src="/logo.svg" 
            alt="Leo Stuani Logo" 
            style={{
              width: '24px',
              height: '24px'
            }}
          />
          <span>Leo Stuani</span>
        </a>
      </div>
    </div>
  );
}