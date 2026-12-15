import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ThreeNfcStandSceneProps {
  accentHex?: string;
  height?: number;
}

export function ThreeNfcStandScene({ accentHex = '#5A775B', height = 280 }: ThreeNfcStandSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, el.clientWidth / el.clientHeight, 0.1, 100);
    camera.position.set(2.4, 2.2, 5.4);
    camera.lookAt(0, 0.4, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const key = new THREE.DirectionalLight(0xfff7ec, 1.8);
    key.position.set(4, 6, 4);
    scene.add(key);

    const glowLight = new THREE.PointLight(new THREE.Color(accentHex), 2.5, 10);
    glowLight.position.set(0, 1.4, 1.6);
    scene.add(glowLight);

    const standGroup = new THREE.Group();
    scene.add(standGroup);

    // Base plinth
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.18, 40),
      new THREE.MeshStandardMaterial({ color: 0x1b211d, roughness: 0.35, metalness: 0.5 })
    );
    base.position.y = -0.7;
    standGroup.add(base);

    // Angled NFC Tap Plate
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.9, 0.12),
      new THREE.MeshPhysicalMaterial({
        color: 0x131715,
        roughness: 0.22,
        metalness: 0.3,
        clearcoat: 0.9,
      })
    );
    plate.position.set(0, 0.2, -0.1);
    plate.rotation.x = -0.28;
    standGroup.add(plate);

    // Accent NFC ring on stand face
    const nfcRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.032, 16, 48),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentHex),
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.65,
      })
    );
    nfcRing.position.set(0, 0.3, 0.02);
    nfcRing.rotation.x = -0.28;
    standGroup.add(nfcRing);

    // Expanding tap wave rings
    const waves: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const w = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 0.42, 48),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(accentHex),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6,
        })
      );
      w.position.set(0, 0.3, 0.08);
      w.rotation.x = -0.28;
      standGroup.add(w);
      waves.push(w);
    }

    // Stylized 3D Smartphone dipping down to tap
    const phone = new THREE.Group();
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 2.05, 0.11),
      new THREE.MeshPhysicalMaterial({
        color: 0x202724,
        metalness: 0.85,
        roughness: 0.2,
        clearcoat: 0.9,
      })
    );
    phone.add(phoneBody);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.93),
      new THREE.MeshStandardMaterial({
        color: 0x0e1310,
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.25,
      })
    );
    screen.position.z = 0.058;
    phone.add(screen);

    phone.position.set(0.35, 1.25, 1.1);
    phone.rotation.set(-0.55, -0.22, 0.12);
    scene.add(phone);

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Smooth rhythmic tap cycle
      const cycle = (t * 0.65) % 1;
      const dip = Math.sin(cycle * Math.PI);
      phone.position.z = 1.45 - dip * 0.92;
      phone.position.y = 1.38 - dip * 0.55;
      phone.rotation.x = -0.45 - dip * 0.25;

      standGroup.rotation.y = Math.sin(t * 0.4) * 0.22;

      waves.forEach((w, idx) => {
        const phase = (t * 0.9 + idx * 0.5) % 1;
        const scale = 1 + phase * 2.4;
        w.scale.set(scale, scale, 1);
        (w.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * (0.3 + dip * 0.55);
      });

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
  }, [accentHex]);

  return <div ref={containerRef} style={{ height }} className="w-full" />;
}
