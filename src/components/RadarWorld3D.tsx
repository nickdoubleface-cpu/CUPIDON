import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AvatarSpec } from '../types';

export interface RadarWorld3DProps {
  avatars: AvatarSpec[];
  selectedAvatarId: string | null;
  onSelectAvatar: (avatar: AvatarSpec) => void;
  userRadarStatus: 'online' | 'autonomous' | 'private' | 'ghost';
  className?: string;
}

const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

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

function createRadarDiskTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090710';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Radial dark cyber-velvet glow
  const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(255, 46, 126, 0.16)');
  grad.addColorStop(0.45, 'rgba(245, 196, 81, 0.06)');
  grad.addColorStop(0.8, 'rgba(157, 78, 221, 0.05)');
  grad.addColorStop(1, 'rgba(9, 7, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric blurred GPS privacy rings
  const radii = [0.12, 0.24, 0.36, 0.46];
  radii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, size * r, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 3 ? 'rgba(245, 196, 81, 0.35)' : 'rgba(255, 255, 255, 0.11)';
    ctx.lineWidth = idx === 3 ? 2 : 1.25;
    if (idx === 1 || idx === 2) ctx.setLineDash([8, 8]);
    else ctx.setLineDash([]);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Subtle compass meridians
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40);
    ctx.lineTo(cx + Math.cos(a) * (size * 0.47), cy + Math.sin(a) * (size * 0.47));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pinColorForStatus(status: 'online' | 'autonomous' | 'private'): number {
  if (status === 'autonomous') return 0xf5c451; // Gold for autonomous mode
  if (status === 'private') return 0x9d4edd; // Violet for in private conversation
  return 0xff2e7e; // Pink/magenta for online
}

export default function RadarWorld3D({
  avatars,
  selectedAvatarId,
  onSelectAvatar,
  userRadarStatus,
  className = '',
}: RadarWorld3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const propsRef = useRef({
    avatars,
    selectedAvatarId,
    onSelectAvatar,
    userRadarStatus,
  });
  propsRef.current = { avatars, selectedAvatarId, onSelectAvatar, userRadarStatus };

  const rebuildPinsRef = useRef<((list: AvatarSpec[]) => void) | null>(null);

  useEffect(() => {
    rebuildPinsRef.current?.(avatars);
  }, [avatars]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090710');
    scene.fog = new THREE.FogExp2('#090710', 0.042);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 9.2, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.3, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5.5;
    controls.maxDistance = 19;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minPolarAngle = Math.PI * 0.12;
    controls.update();

    // Lighting
    scene.add(new THREE.HemisphereLight('#A898D8', '#120C1F', 0.8));
    const dirLight = new THREE.DirectionalLight('#FFE0C2', 1.4);
    dirLight.position.set(8, 14, 10);
    scene.add(dirLight);

    // Base Radar Disk (Blurred GPS Zone Field)
    const diskTex = createRadarDiskTexture();
    diskTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const diskGeo = new THREE.CircleGeometry(9.2, 72);
    const diskMat = new THREE.MeshStandardMaterial({
      map: diskTex,
      roughness: 0.45,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const diskMesh = new THREE.Mesh(diskGeo, diskMat);
    diskMesh.rotation.x = -Math.PI / 2;
    scene.add(diskMesh);

    // Subtle concentric raised gold/rose horizon rings
    const outerRimGeo = new THREE.TorusGeometry(8.6, 0.035, 14, 96);
    const outerRimMat = new THREE.MeshStandardMaterial({
      color: '#F5C451',
      emissive: '#F5C451',
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.9,
    });
    const outerRim = new THREE.Mesh(outerRimGeo, outerRimMat);
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.y = 0.04;
    scene.add(outerRim);

    // Rotating Radar Sweep Beam
    const sweepShape = new THREE.Shape();
    sweepShape.moveTo(0, 0);
    sweepShape.absarc(0, 0, 8.55, 0, Math.PI * 0.16, false);
    sweepShape.lineTo(0, 0);
    const sweepGeo = new THREE.ShapeGeometry(sweepShape, 24);
    const sweepMat = new THREE.MeshBasicMaterial({
      color: '#FF2E7E',
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sweepMesh = new THREE.Mesh(sweepGeo, sweepMat);
    sweepMesh.rotation.x = -Math.PI / 2;
    sweepMesh.position.y = 0.03;
    scene.add(sweepMesh);

    // Center User Sanctuary Beacon
    const centerGroup = new THREE.Group();
    const centerSpireGeo = new THREE.ConeGeometry(0.24, 0.72, 6);
    const centerSpireMat = new THREE.MeshPhysicalMaterial({
      color: '#F5C451',
      emissive: '#F5C451',
      emissiveIntensity: 0.8,
      roughness: 0.18,
      metalness: 0.9,
    });
    const centerSpire = new THREE.Mesh(centerSpireGeo, centerSpireMat);
    centerSpire.position.y = 0.36;
    centerGroup.add(centerSpire);

    const centerAuraGeo = new THREE.RingGeometry(0.45, 0.56, 36);
    const centerAuraMat = new THREE.MeshBasicMaterial({
      color: '#FF2E7E',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const centerAura = new THREE.Mesh(centerAuraGeo, centerAuraMat);
    centerAura.rotation.x = -Math.PI / 2;
    centerAura.position.y = 0.04;
    centerGroup.add(centerAura);
    scene.add(centerGroup);

    // Avatar Pins Group
    const pinsGroup = new THREE.Group();
    scene.add(pinsGroup);

    interface PinEntry {
      avatar: AvatarSpec;
      group: THREE.Group;
      pulseRing: THREE.Mesh;
      headMesh: THREE.Mesh;
      hitProxy: THREE.Mesh;
      phase: number;
    }

    let pinEntries: PinEntry[] = [];
    const hitMeshes: THREE.Object3D[] = [];

    const stemGeo = new THREE.CylinderGeometry(0.028, 0.012, 0.52, 10);
    const orbGeo = new THREE.OctahedronGeometry(0.16, 1);
    const pulseGeo = new THREE.RingGeometry(0.22, 0.32, 24);
    const blurredZoneGeo = new THREE.CircleGeometry(0.55, 24);
    const proxyGeo = new THREE.SphereGeometry(0.42, 8, 8);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });

    const pinMaterials: THREE.Material[] = [];

    function rebuildPins(list: AvatarSpec[]) {
      pinsGroup.clear();
      pinMaterials.forEach((m) => m.dispose());
      pinMaterials.length = 0;
      pinEntries = [];
      hitMeshes.length = 0;

      // Render up to 36 avatars comfortably distributed on the 3D radar
      const slice = list.slice(0, 36);
      slice.forEach((av, idx) => {
        const g = new THREE.Group();
        const x = Math.cos(av.radarAngle) * av.radarRadius;
        const z = Math.sin(av.radarAngle) * av.radarRadius;
        g.position.set(x, 0, z);

        const hex = pinColorForStatus(av.radarStatus);

        // Blurred GPS privacy zone disc (never exact address!)
        const zoneMat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.09,
          depthWrite: false,
        });
        pinMaterials.push(zoneMat);
        const zone = new THREE.Mesh(blurredZoneGeo, zoneMat);
        zone.rotation.x = -Math.PI / 2;
        zone.position.y = 0.02;
        g.add(zone);

        // Gentle pulsing ring on the 3D pin
        const pulseMat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        pinMaterials.push(pulseMat);
        const pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
        pulseRing.rotation.x = -Math.PI / 2;
        pulseRing.position.y = 0.035;
        g.add(pulseRing);

        // Pin stem
        const stemMat = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.4,
          roughness: 0.3,
          metalness: 0.8,
        });
        pinMaterials.push(stemMat);
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.y = 0.28;
        g.add(stem);

        // Faceted glowing avatar beacon
        const headMat = new THREE.MeshPhysicalMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: av.isVip ? 1.15 : 0.75,
          roughness: 0.16,
          metalness: 0.75,
          clearcoat: 0.8,
        });
        pinMaterials.push(headMat);
        const headMesh = new THREE.Mesh(orbGeo, headMat);
        headMesh.position.y = 0.64;
        g.add(headMesh);

        // Invisible clickable proxy sphere on layer 1 for fast raycasting
        const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
        hitProxy.position.y = 0.56;
        hitProxy.userData = { avatar: av };
        hitProxy.layers.set(1);
        g.add(hitProxy);
        hitMeshes.push(hitProxy);

        pinsGroup.add(g);
        pinEntries.push({
          avatar: av,
          group: g,
          pulseRing,
          headMesh,
          hitProxy,
          phase: idx * 0.63,
        });
      });
    }

    rebuildPins(propsRef.current.avatars);
    rebuildPinsRef.current = rebuildPins;

    // Click & hover raycasting (restricted to layer 1)
    _raycaster.layers.set(1);
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 8) return; // Ignore orbit drag
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const av = hits[0].object.userData.avatar as AvatarSpec | undefined;
        if (av) propsRef.current.onSelectAvatar(av);
      }
    };

    let lastMoveTs = 0;
    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveTs < 60) return;
      lastMoveTs = now;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(hitMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 600;
      const h = container.clientHeight || 400;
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
      const t = clock.getElapsedTime();
      const { selectedAvatarId: selId, userRadarStatus: uStatus } = propsRef.current;

      sweepMesh.rotation.z = -t * 0.45;
      centerSpire.rotation.y = t * 0.7;
      centerAuraMat.color.setHex(
        uStatus === 'autonomous'
          ? 0xf5c451
          : uStatus === 'private'
            ? 0x9d4edd
            : uStatus === 'ghost'
              ? 0x6b7280
              : 0xff2e7e,
      );

      for (let i = 0; i < pinEntries.length; i++) {
        const entry = pinEntries[i];
        const isSel = entry.avatar.id === selId;
        const pulse = (Math.sin(t * 2.1 + entry.phase) + 1) * 0.5;
        const ringScale = (isSel ? 1.45 : 0.85) + pulse * 0.65;
        entry.pulseRing.scale.set(ringScale, ringScale, 1);
        (entry.pulseRing.material as THREE.MeshBasicMaterial).opacity =
          (1 - pulse * 0.68) * (isSel ? 0.95 : 0.62);

        entry.headMesh.position.y = (isSel ? 0.84 : 0.62) + Math.sin(t * 2.0 + entry.phase) * 0.06;
        entry.headMesh.rotation.y = t * 0.9 + entry.phase;
        const headScale = isSel ? 1.45 : 1.0;
        entry.headMesh.scale.set(headScale, headScale, headScale);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      pinMaterials.forEach((m) => m.dispose());
      stemGeo.dispose();
      orbGeo.dispose();
      pulseGeo.dispose();
      blurredZoneGeo.dispose();
      proxyGeo.dispose();
      proxyMat.dispose();
      diskGeo.dispose();
      diskMat.dispose();
      diskTex.dispose();
      outerRimGeo.dispose();
      outerRimMat.dispose();
      sweepGeo.dispose();
      sweepMat.dispose();
      centerSpireGeo.dispose();
      centerSpireMat.dispose();
      centerAuraGeo.dispose();
      centerAuraMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglFailed) {
    return (
      <div className={`relative bg-[#090710] flex items-center justify-center ${className}`}>
        <p className="text-sm text-[#A197B0]">Rada 3D ap chaje nan mòd backup...</p>
      </div>
    );
  }

  return <div ref={mountRef} className={`w-full h-full relative ${className}`} />;
}
