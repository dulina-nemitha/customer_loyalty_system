import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createCardFrontTexture,
  createCardBackTexture,
  type CardDesignProps,
} from './cardTexture';

interface ThreeWalletCardProps {
  mode?: 'single' | 'stack';
  card?: CardDesignProps;
  height?: number;
  interactive?: boolean;
  autoSpin?: boolean;
}

const STACK_CARDS: CardDesignProps[] = [
  {
    name: 'SHAX Vintage',
    logoText: 'SHAX',
    category: 'Curated Apparel',
    cardBg: '#141518',
    cardAccent: '#6D926F',
    cardText: '#F5F6F4',
    stamps: 3,
    stampsRequired: 10,
    rewardTitle: '$20 off your next find',
    memberName: 'Alex Mercer',
    serialNumber: 'WC-8821',
  },
  {
    name: 'Ember Coffee Bar',
    logoText: 'EMBER',
    category: 'Coffee & Roastery',
    cardBg: '#191410',
    cardAccent: '#D4A05A',
    cardText: '#FAF5EE',
    stamps: 6,
    stampsRequired: 8,
    rewardTitle: 'Free specialty pour-over',
    memberName: 'Maya Lin',
    serialNumber: 'WC-1042',
  },
  {
    name: 'Lakeshore Barbers',
    logoText: 'LAKESHORE',
    category: 'Barbershop',
    cardBg: '#101820',
    cardAccent: '#5FA8D3',
    cardText: '#F1F6FA',
    stamps: 4,
    stampsRequired: 6,
    rewardTitle: 'Complimentary hot towel cut',
    memberName: 'Devon Ross',
    serialNumber: 'WC-3910',
  },
  {
    name: 'Half&Half Supply',
    logoText: 'HALF&HALF',
    category: 'Bakery & Espresso',
    cardBg: '#1E151B',
    cardAccent: '#D8829D',
    cardText: '#FBF3F6',
    stamps: 5,
    stampsRequired: 6,
    rewardTitle: 'Free pastry box',
    memberName: 'Samira K.',
    serialNumber: 'WC-5519',
  },
];

function createRoundedCardMesh(
  frontTex: THREE.CanvasTexture,
  backTex: THREE.CanvasTexture,
  accentHex: string
): THREE.Group {
  const group = new THREE.Group();
  const w = 2.25;
  const h = 3.25;
  const r = 0.16;
  const depth = 0.055;

  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

  // Metallic beveled rim body
  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 20,
  });
  extrudeGeo.center();

  const rimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(accentHex).lerp(new THREE.Color('#222824'), 0.65),
    metalness: 0.82,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
  });
  const bodyMesh = new THREE.Mesh(extrudeGeo, rimMat);
  group.add(bodyMesh);

  // Rounded plane for front & back faces using ShapeGeometry with normalized UVs
  const faceGeo = new THREE.ShapeGeometry(shape, 20);
  const pos = faceGeo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uvs[i * 2] = (px + w / 2) / w;
    uvs[i * 2 + 1] = (py + h / 2) / h;
  }
  faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontTex,
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
  });
  const frontMesh = new THREE.Mesh(faceGeo, frontMat);
  frontMesh.position.z = depth / 2 + 0.016;
  group.add(frontMesh);

  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    roughness: 0.35,
    metalness: 0.15,
    clearcoat: 0.5,
  });
  const backMesh = new THREE.Mesh(faceGeo, backMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -(depth / 2 + 0.016);
  group.add(backMesh);

  return group;
}

export function ThreeWalletCard({
  mode = 'single',
  card,
  height = 420,
  interactive = true,
  autoSpin = false,
}: ThreeWalletCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const singleGroupRef = useRef<THREE.Group | null>(null);
  const frontMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const backMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const rimMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, el.clientWidth / el.clientHeight, 0.1, 100);
    camera.position.set(0, 0.1, mode === 'stack' ? 7.4 : 6.0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    el.appendChild(renderer.domElement);

    // Studio Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));

    const keyLight = new THREE.DirectionalLight(0xfff7eb, 1.9);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x88c999, 2.4, 18);
    rimLight.position.set(-4, 2, 4);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xe5b77c, 1.6, 16);
    fillLight.position.set(3, -3, 3);
    scene.add(fillLight);

    const root = new THREE.Group();
    scene.add(root);

    const stackGroups: THREE.Group[] = [];
    const disposableTextures: THREE.Texture[] = [];

    if (mode === 'stack') {
      STACK_CARDS.forEach((c, idx) => {
        const fTex = createCardFrontTexture(c);
        const bTex = createCardBackTexture(c);
        disposableTextures.push(fTex, bTex);
        const mesh = createRoundedCardMesh(fTex, bTex, c.cardAccent);
        const offset = idx - 1.5;
        mesh.position.set(offset * 0.78, -idx * 0.14 + 0.15, -idx * 0.52 + 0.65);
        mesh.rotation.y = -0.28 + idx * 0.13;
        mesh.rotation.z = -offset * 0.065;
        root.add(mesh);
        stackGroups.push(mesh);
      });
    } else {
      const initialCard = card || STACK_CARDS[0];
      const fTex = createCardFrontTexture(initialCard);
      const bTex = createCardBackTexture(initialCard);
      disposableTextures.push(fTex, bTex);
      const cardMesh = createRoundedCardMesh(fTex, bTex, initialCard.cardAccent);
      singleGroupRef.current = cardMesh;
      rimMatRef.current = (cardMesh.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      frontMatRef.current = (cardMesh.children[1] as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      backMatRef.current = (cardMesh.children[2] as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      root.add(cardMesh);
    }

    // Subtle floating dust / sparkle particles
    const particleCount = 48;
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 8;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xb7d9b8,
      size: 0.035,
      transparent: true,
      opacity: 0.45,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Pointer interaction (hover parallax + drag 360 spin)
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = mode === 'stack' ? -0.08 : -0.18;
    let targetRotX = 0.08;
    let currentRotY = targetRotY;
    let currentRotX = targetRotX;

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        targetRotY += dx * 0.011;
        targetRotX = Math.max(-0.55, Math.min(0.55, targetRotX + dy * 0.008));
        prevX = e.clientX;
        prevY = e.clientY;
      } else {
        const rect = el.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        if (mode === 'stack') {
          targetRotY = nx * 0.28;
          targetRotX = ny * 0.16;
        } else if (!autoSpin) {
          targetRotY = nx * 0.42;
          targetRotX = ny * 0.22;
        }
      }
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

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

      if (autoSpin && !isDragging) {
        targetRotY += 0.006;
      }

      currentRotY += (targetRotY - currentRotY) * 0.08;
      currentRotX += (targetRotX - currentRotX) * 0.08;

      root.rotation.y = currentRotY;
      root.rotation.x = currentRotX;
      root.position.y = Math.sin(t * 1.4) * 0.08;

      if (mode === 'stack') {
        stackGroups.forEach((g, idx) => {
          g.position.y = -idx * 0.14 + 0.15 + Math.sin(t * 1.5 + idx * 0.9) * 0.06;
        });
      }

      // Orbiting gleam light
      rimLight.position.x = Math.cos(t * 0.7) * 4.5;
      rimLight.position.y = Math.sin(t * 0.5) * 2.5 + 1.2;
      particles.rotation.y = t * 0.04;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      disposableTextures.forEach((tex) => tex.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [mode, interactive, autoSpin]);

  // Live texture hot-swap when card customization props change
  useEffect(() => {
    if (mode !== 'single' || !card || !frontMatRef.current || !backMatRef.current) return;
    const oldFront = frontMatRef.current.map;
    const oldBack = backMatRef.current.map;

    frontMatRef.current.map = createCardFrontTexture(card);
    frontMatRef.current.needsUpdate = true;

    backMatRef.current.map = createCardBackTexture(card);
    backMatRef.current.needsUpdate = true;

    if (rimMatRef.current) {
      rimMatRef.current.color = new THREE.Color(card.cardAccent).lerp(
        new THREE.Color('#222824'),
        0.65
      );
    }

    oldFront?.dispose();
    oldBack?.dispose();
  }, [
    mode,
    card?.name,
    card?.logoText,
    card?.category,
    card?.cardBg,
    card?.cardAccent,
    card?.cardText,
    card?.stamps,
    card?.stampsRequired,
    card?.rewardTitle,
    card?.memberName,
    card?.serialNumber,
    card?.address,
    card?.walkByRadiusMeters,
  ]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="relative w-full select-none cursor-grab active:cursor-grabbing"
    />
  );
}
