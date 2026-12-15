import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ThreeWalkBySceneProps {
  shopName: string;
  radiusMeters: number;
  message: string;
  height?: number;
}

export function ThreeWalkByScene({
  shopName,
  radiusMeters,
  message,
  height = 320,
}: ThreeWalkBySceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inZone, setInZone] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, el.clientWidth / el.clientHeight, 0.1, 100);
    camera.position.set(0, 6.2, 7.6);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xeef6ef, 1.5);
    dirLight.position.set(5, 10, 5);
    scene.add(dirLight);

    // Subtle ground grid
    const grid = new THREE.GridHelper(16, 20, 0x324535, 0x1d2720);
    grid.position.y = -0.02;
    scene.add(grid);

    // Stylized 3D city blocks around the shop
    const blockMat = new THREE.MeshStandardMaterial({
      color: 0x1a221d,
      roughness: 0.75,
      metalness: 0.2,
    });
    const blockCoords: [number, number, number, number, number][] = [
      [-3.4, -2.5, 1.4, 1.2, 1.4],
      [-1.8, -3.2, 1.1, 0.8, 1.2],
      [2.6, -2.8, 1.6, 1.5, 1.3],
      [3.5, 1.6, 1.3, 1.0, 1.8],
      [-3.6, 2.2, 1.5, 0.9, 1.4],
      [1.8, 3.1, 1.2, 0.7, 1.1],
      [-1.5, 3.2, 1.3, 1.1, 1.2],
    ];
    blockCoords.forEach(([x, z, w, h, d]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blockMat);
      b.position.set(x, h / 2, z);
      scene.add(b);
    });

    // Center Shop Beacon Building
    const shopMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.35, 1.15),
      new THREE.MeshStandardMaterial({
        color: 0x5a775b,
        emissive: 0x263a27,
        roughness: 0.3,
        metalness: 0.4,
      })
    );
    shopMesh.position.y = 0.675;
    scene.add(shopMesh);

    // Glowing pin above shop
    const pinMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0xc89b5e,
        emissive: 0x8a6128,
        roughness: 0.2,
        metalness: 0.7,
      })
    );
    pinMesh.position.y = 1.95;
    scene.add(pinMesh);

    // Geofence static boundary ring (scales with radiusMeters)
    const fenceRadius = 1.7 + (Math.min(250, Math.max(50, radiusMeters)) / 250) * 1.4;
    const fenceRing = new THREE.Mesh(
      new THREE.RingGeometry(fenceRadius - 0.05, fenceRadius, 64),
      new THREE.MeshBasicMaterial({
        color: 0x79b47c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      })
    );
    fenceRing.rotation.x = -Math.PI / 2;
    fenceRing.position.y = 0.02;
    scene.add(fenceRing);

    const fenceFill = new THREE.Mesh(
      new THREE.CircleGeometry(fenceRadius, 64),
      new THREE.MeshBasicMaterial({
        color: 0x5a775b,
        transparent: true,
        opacity: 0.14,
      })
    );
    fenceFill.rotation.x = -Math.PI / 2;
    fenceFill.position.y = 0.01;
    scene.add(fenceFill);

    // Expanding pulse radar rings
    const pulses: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const p = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 0.38, 48),
        new THREE.MeshBasicMaterial({
          color: 0x9ce29f,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.5,
        })
      );
      p.rotation.x = -Math.PI / 2;
      p.position.y = 0.03;
      scene.add(p);
      pulses.push(p);
    }

    // Animated Customer walking past the shop
    const customer = new THREE.Group();
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf4f7f4,
        emissive: 0x5a775b,
        emissiveIntensity: 0.7,
      })
    );
    dot.position.y = 0.28;
    customer.add(dot);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.04;
    customer.add(halo);
    scene.add(customer);

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let raf = 0;
    let lastInZone = false;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle camera sway
      camera.position.x = Math.sin(t * 0.25) * 1.4;
      camera.lookAt(0, 0.3, 0);

      pinMesh.rotation.y = t * 1.6;
      pinMesh.position.y = 1.95 + Math.sin(t * 2.4) * 0.14;

      // Expand radar rings
      pulses.forEach((p, idx) => {
        const phase = (t * 0.45 + idx * 0.5) % 1;
        const s = 1 + phase * (fenceRadius * 2.6);
        p.scale.set(s, s, 1);
        (p.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.45;
      });

      // Walk customer along sidewalk path that crosses into the geofence
      const walkX = Math.sin(t * 0.55) * 4.4;
      const walkZ = 1.25;
      customer.position.set(walkX, 0, walkZ);

      const dist = Math.hypot(walkX, walkZ);
      const inside = dist <= fenceRadius;
      if (inside !== lastInZone) {
        lastInZone = inside;
        setInZone(inside);
      }

      (fenceFill.material as THREE.MeshBasicMaterial).opacity = inside ? 0.28 : 0.13;
      (dot.material as THREE.MeshStandardMaterial).emissive.setHex(inside ? 0xc89b5e : 0x5a775b);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [radiusMeters]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0C120E]">
      <div ref={containerRef} style={{ height }} className="w-full" />

      {/* Top badge */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-md">
        <span
          className={`h-2 w-2 rounded-full ${inZone ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`}
        />
        <span>
          {inZone ? 'Customer inside geofence!' : `Monitoring ${radiusMeters}m geofence`}
        </span>
      </div>

      {/* Live iOS Lock Screen Banner Simulation */}
      <div
        className={`pointer-events-none absolute right-3 bottom-3 left-3 transition-all duration-500 ${
          inZone ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
        }`}
      >
        <div className="mx-auto max-w-sm rounded-2xl border border-white/20 bg-white/15 p-3 text-left shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between text-[11px] text-white/75">
            <span className="font-semibold tracking-wide uppercase">Apple Wallet · Nearby</span>
            <span>now</span>
          </div>
          <p className="mt-1 text-sm font-semibold text-white">{shopName}</p>
          <p className="text-xs text-white/85 leading-snug">{message}</p>
        </div>
      </div>
    </div>
  );
}
