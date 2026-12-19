import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AvatarSpec, ProximityLevel } from '../types';

export interface AvatarStage3DProps {
  avatar: AvatarSpec;
  emotion?: string;
  expression?: string;
  gesture?: string;
  proximity?: ProximityLevel;
  jealousyLevel?: number;
  sensuel?: number;
  humour?: number;
  timide?: number;
  isSpeaking?: boolean;
  portraitFocus?: boolean;
  interactiveOrbit?: boolean;
  className?: string;
}

const _rimColorTarget = new THREE.Color();
const _keyColorTarget = new THREE.Color();
const _camTargetPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getEmotionRimHex(emotion: string, jealousyLevel: number, fallbackHex: string): string {
  const e = emotion.toLowerCase();
  if (jealousyLevel >= 65 || e.includes('jalou') || e.includes('frown') || e.includes('pasione') || e.includes('dram')) {
    return '#FF331F'; // deep orange-crimson for jealousy / high tension
  }
  if (e.includes('sensuel') || e.includes('flirt') || e.includes('intense') || e.includes('rose')) {
    return '#FF2E7E'; // neon rose-coral for sensual
  }
  if (e.includes('humour') || e.includes('jwe') || e.includes('playful') || e.includes('vip')) {
    return '#F5C451'; // warm gold for playful / VIP
  }
  if (e.includes('timide') || e.includes('shy') || e.includes('kalm') || e.includes('serene') || e.includes('poet')) {
    return '#7C9CFF'; // cool blue-lilac for calm / poetic
  }
  return fallbackHex;
}

interface RigHandles {
  root: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  haloMesh: THREE.Mesh | null;
  ringMesh: THREE.Mesh;
  particles: THREE.InstancedMesh;
  particleData: { radius: number; speed: number; yBase: number; phase: number; scale: number }[];
  disposables: { dispose: () => void }[];
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.82)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSculptedAvatar(avatar: AvatarSpec, isSoftwareGl: boolean): RigHandles {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.96, 0);
  root.add(upperBody);

  // Materials with clear roughness & metalness contrast (>= 0.25 delta)
  const skinMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(avatar.skinHex),
      roughness: 0.44,
      metalness: 0.02,
      sheen: 0.35,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(avatar.rimHex).lerp(new THREE.Color('#ffffff'), 0.5),
      clearcoat: 0.12,
      clearcoatRoughness: 0.55,
    }),
  );

  const outfitColor = new THREE.Color(avatar.outfitHex);
  const isMetallicOutfit =
    avatar.outfitHex.toLowerCase() === '#c9962c' ||
    avatar.familyId === 'legende-vip' ||
    avatar.familyId === 'neon-nuit';

  const outfitMat = track(
    new THREE.MeshPhysicalMaterial({
      color: outfitColor,
      roughness: isMetallicOutfit ? 0.28 : 0.62,
      metalness: isMetallicOutfit ? 0.65 : 0.12,
      sheen: 0.85,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(avatar.accentHex),
      clearcoat: avatar.familyId === 'neon-nuit' ? 0.75 : 0.15,
    }),
  );

  const goldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(avatar.isVip ? '#F5C451' : avatar.accentHex),
      roughness: 0.16,
      metalness: 0.94,
      clearcoat: 0.6,
    }),
  );

  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.hairHex),
      roughness: 0.58,
      metalness: 0.08,
    }),
  );

  const pedestalMat = track(
    new THREE.MeshStandardMaterial({
      color: '#100C1A',
      roughness: 0.26,
      metalness: 0.68,
    }),
  );

  // 1. Grounded Pedestal + Contact Shadow
  const shadowTex = track(createContactShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(2.6, 2.6));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.005;
  root.add(shadowPlane);

  const baseGeo = track(new THREE.CylinderGeometry(0.68, 0.78, 0.12, 40));
  const baseMesh = new THREE.Mesh(baseGeo, pedestalMat);
  baseMesh.position.y = 0.06;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  const ringGeo = track(new THREE.TorusGeometry(0.73, 0.014, 16, 64));
  const ringMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.accentHex),
      emissive: new THREE.Color(avatar.rimHex),
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.85,
    }),
  );
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.125;
  root.add(ringMesh);

  // 2. Sculpted Lower Gown / Tailored Column (LatheGeometry)
  const isMasc = avatar.gender === 'M';
  const lathePoints = isMasc
    ? [
        new THREE.Vector2(0.01, 0.12),
        new THREE.Vector2(0.28, 0.12),
        new THREE.Vector2(0.24, 0.55),
        new THREE.Vector2(0.27, 0.96),
      ]
    : [
        new THREE.Vector2(0.01, 0.12),
        new THREE.Vector2(0.46, 0.12),
        new THREE.Vector2(0.32, 0.45),
        new THREE.Vector2(0.26, 0.74),
        new THREE.Vector2(0.2, 0.96),
      ];
  const lowerGeo = track(new THREE.LatheGeometry(lathePoints, 32));
  const lowerMesh = new THREE.Mesh(lowerGeo, outfitMat);
  lowerMesh.castShadow = !isSoftwareGl;
  lowerMesh.receiveShadow = true;
  root.add(lowerMesh);

  // 3. Sculpted Torso & Couture Shoulders
  const torsoPts = isMasc
    ? [
        new THREE.Vector2(0.25, 0.0),
        new THREE.Vector2(0.28, 0.22),
        new THREE.Vector2(0.36, 0.52),
        new THREE.Vector2(0.24, 0.65),
        new THREE.Vector2(0.11, 0.7),
      ]
    : [
        new THREE.Vector2(0.19, 0.0),
        new THREE.Vector2(0.25, 0.24),
        new THREE.Vector2(0.29, 0.46),
        new THREE.Vector2(0.21, 0.6),
        new THREE.Vector2(0.095, 0.67),
      ];
  const torsoGeo = track(new THREE.LatheGeometry(torsoPts, 32));
  const torsoMesh = new THREE.Mesh(torsoGeo, outfitMat);
  torsoMesh.castShadow = !isSoftwareGl;
  upperBody.add(torsoMesh);

  // Sculpted shoulder caps & arms silhouette
  const shoulderOffset = isMasc ? 0.34 : 0.26;
  const shoulderGeo = track(new THREE.SphereGeometry(isMasc ? 0.125 : 0.098, 20, 16));
  const armGeo = track(new THREE.CapsuleGeometry(isMasc ? 0.072 : 0.056, 0.42, 8, 16));
  const isBareShoulder = avatar.outfitType === 'gown' || avatar.outfitType === 'corset';

  [-1, 1].forEach((side) => {
    const sh = new THREE.Mesh(shoulderGeo, isBareShoulder ? skinMat : outfitMat);
    sh.position.set(side * shoulderOffset, 0.52, 0);
    upperBody.add(sh);

    const arm = new THREE.Mesh(armGeo, isBareShoulder ? skinMat : outfitMat);
    arm.position.set(side * (shoulderOffset + 0.05), 0.25, 0.02);
    arm.rotation.z = side * -0.14;
    upperBody.add(arm);
  });

  // Couture lapels / collar / cape accent
  if (avatar.outfitType === 'blazer' || avatar.outfitType === 'coat' || avatar.outfitType === 'cyber_jacket') {
    const lapelGeo = track(new THREE.BoxGeometry(0.08, 0.36, 0.04));
    [-1, 1].forEach((side) => {
      const lapel = new THREE.Mesh(lapelGeo, goldMat);
      lapel.position.set(side * 0.11, 0.45, 0.24);
      lapel.rotation.z = side * 0.22;
      lapel.rotation.y = side * -0.25;
      upperBody.add(lapel);
    });
  } else {
    // Haute couture waist belt / metallic collar
    const collarGeo = track(new THREE.TorusGeometry(isMasc ? 0.145 : 0.125, 0.018, 12, 32));
    const collar = new THREE.Mesh(collarGeo, goldMat);
    collar.rotation.x = Math.PI / 2.2;
    collar.position.set(0, 0.65, 0.02);
    upperBody.add(collar);
  }

  // Optional Sculptural Couture Cape or Wings (VIP / Haute Couture)
  if (avatar.outfitType === 'couture_cape' || avatar.hasWings) {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.45, 0.45, 0.85, 0.35, 0.72, -0.35);
    wingShape.bezierCurveTo(0.45, -0.55, 0.18, -0.38, 0, -0.18);
    const wingGeo = track(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      }),
    );
    const wingMat = track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(avatar.isVip ? '#F5C451' : avatar.accentHex),
        roughness: 0.22,
        metalness: 0.88,
        emissive: new THREE.Color(avatar.rimHex),
        emissiveIntensity: 0.25,
      }),
    );
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.position.set(side * 0.12, 0.56, -0.18);
      wing.scale.x = side;
      wing.rotation.y = side * -0.38;
      upperBody.add(wing);
    });
  }

  // 4. Neck & Head Group
  const neckGeo = track(new THREE.CylinderGeometry(0.088, 0.105, 0.22, 24));
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.set(0, 0.73, 0);
  upperBody.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.96, 0.02);
  upperBody.add(headGroup);

  // Sculpted stylized haute-couture head
  const headGeo = track(new THREE.SphereGeometry(0.225, 32, 28));
  headGeo.scale(0.92, 1.12, 0.96);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = !isSoftwareGl;
  headGroup.add(headMesh);

  // Subtle nose bridge
  const noseGeo = track(new THREE.ConeGeometry(0.026, 0.08, 12));
  const noseMesh = new THREE.Mesh(noseGeo, skinMat);
  noseMesh.position.set(0, -0.01, 0.215);
  noseMesh.rotation.x = Math.PI * 0.14;
  headGroup.add(noseMesh);

  // Expressive eyes (sclera + iris + luminous catchlight)
  const scleraMat = track(new THREE.MeshStandardMaterial({ color: '#F6F4F9', roughness: 0.2 }));
  const irisMat = track(
    new THREE.MeshStandardMaterial({
      color: avatar.familyId === 'neon-nuit' ? '#FF2E7E' : '#2C1A12',
      emissive: new THREE.Color(avatar.rimHex),
      emissiveIntensity: 0.22,
      roughness: 0.15,
    }),
  );
  const eyeGeo = track(new THREE.SphereGeometry(0.032, 16, 14));
  const irisGeo = track(new THREE.SphereGeometry(0.018, 14, 12));

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(eyeGeo, scleraMat);
    eye.scale.set(1.15, 0.78, 0.65);
    eye.position.set(side * 0.078, 0.032, 0.188);
    headGroup.add(eye);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(side * 0.078, 0.032, 0.205);
    headGroup.add(iris);
  });

  // Animated eyebrows
  const browGeo = track(new THREE.CapsuleGeometry(0.0085, 0.056, 6, 10));
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.rotation.z = Math.PI / 2;
  leftBrow.position.set(-0.078, 0.082, 0.195);
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.rotation.z = Math.PI / 2;
  rightBrow.position.set(0.078, 0.082, 0.195);
  headGroup.add(rightBrow);

  // Expressive lips
  const lipColor =
    avatar.familyId === 'minuit-rouge'
      ? '#B31232'
      : avatar.gender === 'M'
        ? new THREE.Color(avatar.skinHex).multiplyScalar(0.75)
        : '#9E3852';
  const lipMat = track(
    new THREE.MeshPhysicalMaterial({
      color: lipColor,
      roughness: 0.25,
      clearcoat: avatar.gender === 'M' ? 0.15 : 0.7,
    }),
  );
  const mouthGeo = track(new THREE.CapsuleGeometry(0.015, 0.052, 8, 12));
  const mouthMesh = new THREE.Mesh(mouthGeo, lipMat);
  mouthMesh.rotation.z = Math.PI / 2;
  mouthMesh.position.set(0, -0.092, 0.192);
  headGroup.add(mouthMesh);

  // Signature earrings / hoops
  if (avatar.gender !== 'M' || avatar.isVip) {
    const hoopGeo = track(new THREE.TorusGeometry(0.036, 0.0055, 10, 24));
    [-1, 1].forEach((side) => {
      const hoop = new THREE.Mesh(hoopGeo, goldMat);
      hoop.position.set(side * 0.215, -0.045, 0.01);
      hoop.rotation.y = Math.PI / 2;
      headGroup.add(hoop);
    });
  }

  // 5. Procedural Sculpted Hair Architecture
  const hairCrownGeo = track(new THREE.SphereGeometry(0.242, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.62));
  hairCrownGeo.scale(0.95, 1.1, 1.0);
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.03, -0.015);
  headGroup.add(hairCrown);

  if (avatar.hairStyle === 'locs' || avatar.hairStyle === 'braids' || avatar.hairStyle === 'long_straight') {
    const strandGeo = track(new THREE.CapsuleGeometry(0.024, 0.44, 6, 10));
    for (let i = 0; i < 11; i++) {
      const angle = Math.PI * 0.15 + (i / 10) * Math.PI * 1.7;
      if (Math.sin(angle) > 0.55) continue; // keep face clear
      const strand = new THREE.Mesh(strandGeo, hairMat);
      strand.position.set(Math.cos(angle) * 0.21, -0.14, Math.sin(angle) * 0.19 - 0.04);
      strand.rotation.z = Math.cos(angle) * -0.15;
      headGroup.add(strand);
    }
  } else if (avatar.hairStyle === 'updo') {
    const bunGeo = track(new THREE.SphereGeometry(0.115, 20, 18));
    const bun = new THREE.Mesh(bunGeo, hairMat);
    bun.position.set(0, 0.28, -0.06);
    headGroup.add(bun);
  } else if (avatar.hairStyle === 'ponytail') {
    const ponyGeo = track(new THREE.CapsuleGeometry(0.055, 0.34, 8, 12));
    const pony = new THREE.Mesh(ponyGeo, hairMat);
    pony.position.set(0, 0.06, -0.27);
    pony.rotation.x = 0.45;
    headGroup.add(pony);
  } else if (avatar.hairStyle === 'twintails') {
    const tailGeo = track(new THREE.CapsuleGeometry(0.046, 0.3, 8, 12));
    [-1, 1].forEach((side) => {
      const tail = new THREE.Mesh(tailGeo, hairMat);
      tail.position.set(side * 0.24, 0.02, -0.1);
      tail.rotation.z = side * -0.35;
      headGroup.add(tail);
    });
  } else if (avatar.hairStyle === 'curls' || avatar.hairStyle === 'coils' || avatar.hairStyle === 'waves') {
    const puffGeo = track(new THREE.SphereGeometry(0.088, 14, 12));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      if (Math.sin(a) > 0.5) continue;
      const puff = new THREE.Mesh(puffGeo, hairMat);
      puff.position.set(Math.cos(a) * 0.22, 0.06 + (i % 2) * 0.09, Math.sin(a) * 0.2 - 0.04);
      headGroup.add(puff);
    }
  } else if (avatar.hairStyle === 'bob') {
    const bobGeo = track(new THREE.CylinderGeometry(0.24, 0.22, 0.28, 24, 1, true, Math.PI * 0.72, Math.PI * 1.56));
    const bob = new THREE.Mesh(bobGeo, hairMat);
    bob.position.set(0, -0.05, -0.02);
    headGroup.add(bob);
  }

  // Optional Cyber Visor (Néon Nuit)
  if (avatar.hasVisor) {
    const visorGeo = track(new THREE.CylinderGeometry(0.228, 0.228, 0.068, 28, 1, true, -Math.PI * 0.38, Math.PI * 0.76));
    const visorMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#FF2E7E',
        emissive: '#FF2E7E',
        emissiveIntensity: 0.55,
        roughness: 0.08,
        metalness: 0.2,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
      }),
    );
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.035, 0.012);
    headGroup.add(visor);
  }

  // Optional Golden Halo / Crown (VIP & Haute Couture)
  let haloMesh: THREE.Mesh | null = null;
  if (avatar.hasCrownOrHalo) {
    const haloGeo = track(new THREE.TorusGeometry(0.32, 0.011, 12, 48));
    const haloMat = track(
      new THREE.MeshStandardMaterial({
        color: '#F5C451',
        emissive: '#F5C451',
        emissiveIntensity: 1.2,
        roughness: 0.15,
        metalness: 0.95,
      }),
    );
    haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.set(0, 0.18, -0.14);
    haloMesh.rotation.x = 0.22;
    headGroup.add(haloMesh);
  }

  // 6. Instanced Floating Aura Particles (Gold Dust / Rose Embers)
  const particleCount = avatar.isVip ? 48 : 28;
  const pGeo = track(new THREE.OctahedronGeometry(0.014, 0));
  const pMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(avatar.isVip ? '#F5C451' : avatar.accentHex),
      emissive: new THREE.Color(avatar.isVip ? '#F5C451' : avatar.rimHex),
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.9,
    }),
  );
  const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
  particles.frustumCulled = false;

  const particleData: RigHandles['particleData'] = [];
  for (let i = 0; i < particleCount; i++) {
    particleData.push({
      radius: 0.65 + ((i * 37) % 100) / 100 * 0.72,
      speed: 0.25 + ((i * 19) % 100) / 100 * 0.45,
      yBase: 0.2 + ((i * 53) % 100) / 100 * 2.1,
      phase: (i / particleCount) * Math.PI * 2,
      scale: 0.55 + ((i * 29) % 100) / 100 * 0.95,
    });
  }
  root.add(particles);

  return {
    root,
    upperBody,
    headGroup,
    leftBrow,
    rightBrow,
    mouthMesh,
    haloMesh,
    ringMesh,
    particles,
    particleData,
    disposables,
  };
}

export default function AvatarStage3D({
  avatar,
  emotion = 'sensuel',
  expression = 'soft_smile',
  gesture = 'subtle_sway',
  proximity = 'mid',
  jealousyLevel = 20,
  sensuel = 70,
  humour = 60,
  timide = 25,
  isSpeaking = false,
  portraitFocus = false,
  interactiveOrbit = true,
  className = '',
}: AvatarStage3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Store reactive animation props in a ref so React updates NEVER recreate the WebGL context
  const stateRef = useRef({
    emotion,
    expression,
    gesture,
    proximity,
    jealousyLevel,
    sensuel,
    humour,
    timide,
    isSpeaking,
    portraitFocus,
    avatar,
  });

  stateRef.current = {
    emotion,
    expression,
    gesture,
    proximity,
    jealousyLevel,
    sensuel,
    humour,
    timide,
    isSpeaking,
    portraitFocus,
    avatar,
  };

  // Track avatar ID changes to swap sculpted 3D mesh without tearing down WebGLRenderer
  const sceneControllerRef = useRef<{
    rebuildAvatar: (nextAvatar: AvatarSpec) => void;
  } | null>(null);

  useEffect(() => {
    sceneControllerRef.current?.rebuildAvatar(avatar);
  }, [avatar.id]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 400, container.clientHeight || 500);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => setWebglFailed(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090710');
    scene.fog = new THREE.FogExp2('#090710', 0.085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 500;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0, 1.85, portraitFocus ? 2.45 : 3.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.52, 0);
    controls.enablePan = false;
    controls.enableZoom = interactiveOrbit;
    controls.enableRotate = interactiveOrbit;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.65;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = Math.PI * 0.26;
    controls.maxPolarAngle = Math.PI * 0.62;
    let userInteracting = false;
    controls.addEventListener('start', () => {
      userInteracting = true;
    });
    controls.update();

    // Balanced 3-Point Studio + Dynamic Emotion Rim Lighting
    const hemiLight = new THREE.HemisphereLight('#C6D4FF', '#1C1024', 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFE4CC', 1.85);
    keyLight.position.set(2.4, 3.6, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Dynamic emotion rim light (changes color smoothly by emotion!)
    const rimLight = new THREE.PointLight(
      getEmotionRimHex(stateRef.current.emotion, stateRef.current.jealousyLevel, stateRef.current.avatar.rimHex),
      9.5,
      12,
      1.6,
    );
    rimLight.position.set(-1.65, 2.15, -1.35);
    scene.add(rimLight);

    const rimLight2 = new THREE.PointLight('#F5C451', 4.5, 10, 1.8);
    rimLight2.position.set(1.75, 1.45, -1.2);
    scene.add(rimLight2);

    // Subtle atmospheric obsidian stage floor
    const floorGeo = new THREE.CircleGeometry(6, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0C0916',
      roughness: 0.42,
      metalness: 0.35,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    let rig = buildSculptedAvatar(stateRef.current.avatar, isSoftwareGl);
    scene.add(rig.root);

    const disposeRig = (target: RigHandles) => {
      scene.remove(target.root);
      target.disposables.forEach((d) => d.dispose());
    };

    sceneControllerRef.current = {
      rebuildAvatar: (nextAvatar: AvatarSpec) => {
        disposeRig(rig);
        rig = buildSculptedAvatar(nextAvatar, isSoftwareGl);
        scene.add(rig.root);
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 300;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();
      const s = stateRef.current;

      // 1. Dynamic rim light color interpolation based on emotion & jealousy
      const targetRimHex = getEmotionRimHex(s.emotion, s.jealousyLevel, s.avatar.rimHex);
      _rimColorTarget.set(targetRimHex);
      rimLight.color.lerp(_rimColorTarget, 1 - Math.exp(-3.5 * dt));

      const ringMat = rig.ringMesh.material as THREE.MeshStandardMaterial;
      ringMat.emissive.lerp(_rimColorTarget, 1 - Math.exp(-3.5 * dt));

      _keyColorTarget.set(s.jealousyLevel >= 65 ? '#FFD4C2' : '#FFE7D1');
      keyLight.color.lerp(_keyColorTarget, 1 - Math.exp(-2.5 * dt));

      // 2. Smooth proximity camera framing (unless user manually orbited)
      if (!userInteracting) {
        const baseZ = s.portraitFocus ? 2.38 : 3.05;
        const proxDelta = s.proximity === 'close' ? -0.42 : s.proximity === 'guard' ? 0.45 : 0;
        const targetY = s.portraitFocus ? 1.72 : 1.58;
        _camTargetPos.set(
          Math.sin(t * 0.35) * 0.12,
          targetY + (s.proximity === 'close' ? 0.14 : 0),
          baseZ + proxDelta,
        );
        camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.0 * dt));
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          s.portraitFocus ? 1.62 : 1.42,
          4,
          dt,
        );
      }
      controls.update();

      // 3. Live posture, sliders & gesture choreography
      const breath = Math.sin(t * 1.9) * 0.012;
      rig.upperBody.position.y = 0.96 + breath;

      // Sensuel / Timide / Jaloux / Humour live posture
      const shyTurn = ((s.timide - 40) / 100) * 0.28;
      const sensualLean = ((s.sensuel - 50) / 100) * 0.1;
      const guardTurn = s.proximity === 'guard' ? 0.34 : 0;
      const gestureYaw =
        s.gesture === 'glance_away'
          ? 0.38
          : s.gesture === 'graceful_flourish'
            ? Math.sin(t * 2.2) * 0.24
            : Math.sin(t * 0.9) * 0.08;

      const targetBodyY = shyTurn + guardTurn + gestureYaw * 0.45;
      rig.upperBody.rotation.y = THREE.MathUtils.damp(rig.upperBody.rotation.y, targetBodyY, 4.5, dt);

      const targetLeanX =
        s.gesture === 'lean_in' || s.proximity === 'close'
          ? 0.12 + sensualLean
          : s.proximity === 'guard'
            ? -0.08
            : sensualLean;
      rig.upperBody.rotation.x = THREE.MathUtils.damp(rig.upperBody.rotation.x, targetLeanX, 4.2, dt);

      // Head tilt & nod
      const targetHeadZ =
        s.gesture === 'head_tilt' || s.sensuel > 72
          ? 0.12 * Math.sin(t * 0.7 + 0.8) + 0.07
          : s.humour > 75
            ? Math.sin(t * 2.4) * 0.07
            : Math.sin(t * 0.6) * 0.035;
      const targetHeadX =
        s.gesture === 'confident_nod'
          ? Math.sin(t * 3.8) * 0.09
          : s.timide > 65
            ? 0.1
            : -0.02;

      rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targetHeadZ, 5, dt);
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadX, 5, dt);
      rig.headGroup.rotation.y = THREE.MathUtils.damp(
        rig.headGroup.rotation.y,
        -targetBodyY * 0.45 + Math.sin(t * 0.85) * 0.06,
        5,
        dt,
      );

      // Eyebrows react to jealousy & expression
      const isJealous = s.jealousyLevel >= 60 || s.expression === 'jealous_frown';
      const browTilt = isJealous ? 0.28 : s.expression === 'shy_blush' ? -0.15 : 0.04;
      rig.leftBrow.rotation.z = THREE.MathUtils.damp(
        rig.leftBrow.rotation.z,
        Math.PI / 2 - browTilt,
        6,
        dt,
      );
      rig.rightBrow.rotation.z = THREE.MathUtils.damp(
        rig.rightBrow.rotation.z,
        Math.PI / 2 + browTilt,
        6,
        dt,
      );

      // Mouth / lips animate when TTS is playing or smiling
      const speakPulse = s.isSpeaking ? 1.0 + Math.abs(Math.sin(t * 14)) * 0.85 : 1.0;
      const smileWidth =
        s.expression === 'playful_smirk' || s.expression === 'soft_smile' || s.humour > 70
          ? 1.18
          : isJealous
            ? 0.85
            : 1.0;
      rig.mouthMesh.scale.y = THREE.MathUtils.damp(rig.mouthMesh.scale.y, smileWidth, 8, dt);
      rig.mouthMesh.scale.x = THREE.MathUtils.damp(rig.mouthMesh.scale.x, speakPulse, 14, dt);

      if (rig.haloMesh) {
        rig.haloMesh.rotation.z = t * 0.35;
      }

      // 4. Instanced floating aura particles
      for (let i = 0; i < rig.particleData.length; i++) {
        const pd = rig.particleData[i];
        const a = t * pd.speed + pd.phase;
        _dummy.position.set(
          Math.cos(a) * pd.radius,
          pd.yBase + Math.sin(t * 1.1 + pd.phase) * 0.14,
          Math.sin(a) * pd.radius,
        );
        _dummy.rotation.set(t * 0.8 + i, t * 0.6, 0);
        const sc = pd.scale * (0.85 + Math.sin(t * 2.5 + i) * 0.2);
        _dummy.scale.set(sc, sc, sc);
        _dummy.updateMatrix();
        rig.particles.setMatrixAt(i, _dummy.matrix);
      }
      rig.particles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      disposeRig(rig);
      floorGeo.dispose();
      floorMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [interactiveOrbit, portraitFocus]);

  if (webglFailed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#090710] flex items-center justify-center ${className}`}
      >
        <img
          src="/src/assets/images/cupidon_velvet_sanctuary_1797698731702.jpg"
          alt={avatar.displayName}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="relative z-10 text-center px-6">
          <p className="font-display text-2xl text-white">{avatar.displayName}</p>
          <p className="text-xs text-[#A197B0] mt-1">{avatar.familyName} · {avatar.id}</p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className={`w-full h-full relative ${className}`} />;
}
