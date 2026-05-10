/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Points, PointMaterial, Sphere, MeshDistortMaterial, Float } from "@react-three/drei";
import * as THREE from "three";

function AnimatedSphere({ driftScore }: { driftScore: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  
  // Interpolate color from green (#00ff9f) to red (#ff2d55)
  const color = useMemo(() => {
    const c1 = new THREE.Color("#00ff9f");
    const c2 = new THREE.Color("#ff2d55");
    return c1.lerp(c2, driftScore);
  }, [driftScore]);

  useFrame((state) => {
    if (!meshRef.current) return;
    
    const t = state.clock.getElapsedTime();
    
    // Continuous rotation
    meshRef.current.rotation.y += 0.005;
    meshRef.current.rotation.z += 0.002;
    
    // Scale pulse proportional to drift
    const pulse = 1 + Math.sin(t * 2) * (0.05 + driftScore * 0.15);
    meshRef.current.scale.set(pulse, pulse, pulse);
    
    // JITTER EFFECT: Random offset when drift is high
    if (driftScore > 0.4) {
      meshRef.current.position.x = (Math.random() - 0.5) * driftScore * 0.15;
      meshRef.current.position.y = (Math.random() - 0.5) * driftScore * 0.15;
    } else {
      meshRef.current.position.x = 0;
      meshRef.current.position.y = 0;
    }
  });

  return (
    <Float speed={2} rotationIntensity={1} floatIntensity={2}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[1, 64, 64]} />
        <MeshDistortMaterial
          color={color}
          speed={driftScore * 10}
          distort={0.3 + driftScore * 0.5}
          radius={1}
          wireframe
        />
      </mesh>
    </Float>
  );
}

function StarField() {
  const points = useMemo(() => {
    const p = new Float32Array(600);
    for (let i = 0; i < 600; i++) {
      p[i] = (Math.random() - 0.5) * 10;
    }
    return p;
  }, []);

  return (
    <Points positions={points}>
      <PointMaterial
        transparent
        color="#00ff9f"
        size={0.02}
        sizeAttenuation={true}
        depthWrite={false}
      />
    </Points>
  );
}

export default function DriftSphere({ driftScore = 0 }: { driftScore?: number }) {
  return (
    <div className="w-full h-[360px] relative">
      <Canvas camera={{ position: [0, 0, 3], fov: 45 }}>
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1} color="#ffffff" />
        <AnimatedSphere driftScore={driftScore} />
        <StarField />
      </Canvas>
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-center pointer-events-none">
        <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-terminal-green opacity-50">
          Neural Stability Index
        </div>
        <div className={`text-2xl font-bold tracking-tighter ${driftScore > 0.5 ? 'text-terminal-red glow-red' : 'text-terminal-green glow-green'}`}>
          {(100 - driftScore * 100).toFixed(2)}%
        </div>
      </div>
    </div>
  );
}
