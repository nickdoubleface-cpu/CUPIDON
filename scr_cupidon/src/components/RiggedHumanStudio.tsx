import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Camera, Eye, EyeOff, Loader2, Send, Trash2, Upload, Waypoints } from 'lucide-react';
import { AVATAR_CATALOG, getAvatarById } from '../data/avatars';
import { HumanAvatarAI, type AvatarExpressionCue } from '../services/humanAvatarMemory';
import type { AvatarSpec } from '../types';

type CameraPreset = 'full' | 'face' | 'side';
type MorphControl = 'smile' | 'jaw' | 'blink';

interface AnimationOption {
  value: string;
  label: string;
}

interface StudioActions {
  loadFiles: (files: FileList | null) => void;
  setCamera: (preset: CameraPreset) => void;
  setAnimation: (value: string) => void;
  setMorph: (control: MorphControl, value: number) => void;
  setHeadYaw: (value: number) => void;
  showSkeleton: (show: boolean) => void;
  setWireframe: (enabled: boolean) => void;
}

function createFallbackRig(avatar: AvatarSpec) {
  const root = new THREE.Group();
  const bones: Record<string, THREE.Bone> = {};
  const skin = new THREE.MeshPhysicalMaterial({
    color: avatar.skinHex,
    roughness: 0.48,
    sheen: 0.2,
    clearcoat: 0.08,
  });
  const outfit = new THREE.MeshPhysicalMaterial({
    color: avatar.outfitHex,
    roughness: 0.42,
    metalness: 0.18,
    clearcoat: 0.24,
  });

  const hips = new THREE.Bone();
  hips.name = 'Hips';
  hips.position.y = 0.84;
  root.add(hips);
  const spine = new THREE.Bone();
  spine.name = 'Spine';
  spine.position.y = 0.08;
  hips.add(spine);
  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.y = 0.38;
  spine.add(chest);
  const neck = new THREE.Bone();
  neck.name = 'Neck';
  neck.position.y = 0.35;
  chest.add(neck);
  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.y = 0.18;
  neck.add(head);
  bones.spine = spine;
  bones.head = head;

  const makeCapsule = (
    radius: number,
    length: number,
    material: THREE.Material,
    parent: THREE.Object3D,
    position: THREE.Vector3,
  ) => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, 16), material);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.38, 8, 20), outfit);
  torso.position.y = 0.17;
  torso.castShadow = true;
  torso.receiveShadow = true;
  chest.add(torso);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), skin);
  headMesh.scale.set(0.9, 1.12, 0.95);
  headMesh.castShadow = true;
  head.add(headMesh);

  const legBones: THREE.Bone[] = [];
  const armBones: THREE.Bone[] = [];
  [-1, 1].forEach((side) => {
    const thigh = new THREE.Bone();
    thigh.name = side < 0 ? 'LeftUpperLeg' : 'RightUpperLeg';
    thigh.position.set(side * 0.13, -0.02, 0);
    hips.add(thigh);
    legBones.push(thigh);
    makeCapsule(0.075, 0.34, outfit, thigh, new THREE.Vector3(0, -0.22, 0));
    const shin = new THREE.Bone();
    shin.name = side < 0 ? 'LeftLowerLeg' : 'RightLowerLeg';
    shin.position.y = -0.42;
    thigh.add(shin);
    makeCapsule(0.06, 0.35, outfit, shin, new THREE.Vector3(0, -0.22, 0));

    const shoulder = new THREE.Bone();
    shoulder.name = side < 0 ? 'LeftUpperArm' : 'RightUpperArm';
    shoulder.position.set(side * 0.29, 0.31, 0);
    chest.add(shoulder);
    armBones.push(shoulder);
    makeCapsule(0.065, 0.22, skin, shoulder, new THREE.Vector3(side * 0.025, -0.16, 0));
    const forearm = new THREE.Bone();
    forearm.name = side < 0 ? 'LeftForearm' : 'RightForearm';
    forearm.position.y = -0.32;
    shoulder.add(forearm);
    makeCapsule(0.052, 0.2, skin, forearm, new THREE.Vector3(0, -0.14, 0));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), skin);
    hand.position.y = -0.3;
    hand.scale.set(0.75, 1.3, 0.72);
    hand.castShadow = true;
    forearm.add(hand);
  });

  return { root, bones, legBones, armBones };
}

function disposeObject(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
    meshMaterials.forEach((material) => {
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) textures.add(value);
      });
    });
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

function setMaterialWireframe(material: THREE.Material, enabled: boolean) {
  if (
    material instanceof THREE.MeshBasicMaterial ||
    material instanceof THREE.MeshLambertMaterial ||
    material instanceof THREE.MeshPhongMaterial ||
    material instanceof THREE.MeshStandardMaterial
  ) {
    material.wireframe = enabled;
  }
}

export default function RiggedHumanStudio({
  avatar,
  userId,
  canManageAvatars = false,
}: {
  avatar: AvatarSpec;
  userId: string;
  canManageAvatars?: boolean;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<Partial<StudioActions>>({});
  const [selectedAvatarId, setSelectedAvatarId] = useState(avatar.id);
  const [chatInput, setChatInput] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [autonomyEnabled, setAutonomyEnabled] = useState(false);
  const [memoryRevision, setMemoryRevision] = useState(0);
  const [memoryError, setMemoryError] = useState('');
  const [status, setStatus] = useState('Modèl fallback la pare · Chaje yon fichye GLB oswa VRM lokal.');
  const [loading, setLoading] = useState(false);
  const [animations, setAnimations] = useState<AnimationOption[]>([
    { value: 'idle', label: 'Idle (Respirasyon)' },
  ]);
  const [animation, setAnimationState] = useState('idle');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [skeletonVisible, setSkeletonVisible] = useState(false);
  const [wireframe, setWireframeState] = useState(false);
  const [morphAvailable, setMorphAvailable] = useState(false);
  const [smile, setSmile] = useState(0);
  const [jaw, setJaw] = useState(0);
  const [blink, setBlink] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const studioAvatars = useMemo(() => {
    const choices: AvatarSpec[] = [avatar];
    const seen = new Set([avatar.id]);
    for (const style of ['locs', 'braids', 'updo'] as const) {
      const candidate = AVATAR_CATALOG.find(
        (item) => item.hairStyle === style && !seen.has(item.id),
      );
      if (candidate) {
        choices.push(candidate);
        seen.add(candidate.id);
      }
      if (choices.length === 3) break;
    }
    for (const candidate of AVATAR_CATALOG) {
      if (choices.length === 3) break;
      if (!seen.has(candidate.id)) choices.push(candidate);
    }
    return choices;
  }, [avatar]);

  const activeAvatar = useMemo(
    () => getAvatarById(selectedAvatarId),
    [selectedAvatarId],
  );
  const aiEngine = useMemo(
    () => new HumanAvatarAI(activeAvatar.id, activeAvatar.displayName, userId),
    [activeAvatar.id, activeAvatar.displayName, userId],
  );
  const memoryView = useMemo(
    () =>
      JSON.stringify(
        {
          avatar: aiEngine.avatarId,
          autonomy: `${Math.round(aiEngine.autonomy * 100)}%`,
          responseComplexity: `${Math.round(aiEngine.responseComplexity * 100)}%`,
          mood: aiEngine.state.mood,
          working: aiEngine.state.workingMemory.slice(-3),
          episodicCount: aiEngine.state.episodicMemory.length,
          recentEpisodes: aiEngine.state.episodicMemory.slice(-3),
          semanticTerms: Object.keys(aiEngine.state.semanticMemory).slice(0, 8),
        },
        null,
        2,
      ),
    [aiEngine, memoryRevision],
  );

  useEffect(() => {
    setSelectedAvatarId(avatar.id);
  }, [avatar.id]);

  useEffect(() => {
    setAiReply('');
    setChatInput('');
    setSmile(0);
    setJaw(0);
    setBlink(0);
    actionsRef.current.setHeadYaw?.(0);
  }, [activeAvatar.id]);

  useEffect(() => {
    setMemoryError(aiEngine.storageError);
  }, [aiEngine]);

  useEffect(() => {
    if (!autonomyEnabled) return;
    const timer = window.setInterval(() => {
      const tick = aiEngine.autonomyTick();
      if (tick.acted && tick.action && tick.expressions) {
        setAiReply(`Otonomi lokal: ${tick.action.note}`);
        applyExpressionCue(tick.expressions);
      }
      setMemoryRevision((revision) => revision + 1);
      setMemoryError(aiEngine.storageError);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [aiEngine, autonomyEnabled]);

  function applyExpressionCue(cue: AvatarExpressionCue) {
    setSmile(cue.smile);
    setJaw(cue.jaw);
    setBlink(cue.blink);
    actionsRef.current.setMorph?.('smile', cue.smile);
    actionsRef.current.setMorph?.('jaw', cue.jaw);
    actionsRef.current.setMorph?.('blink', cue.blink);
    actionsRef.current.setHeadYaw?.(cue.headYaw);
  }

  function sendMessage() {
    const message = chatInput.trim();
    if (!message) return;
    const response = aiEngine.respond(message);
    setAiReply(response.reply);
    applyExpressionCue(response.expressions);
    setChatInput('');
    setMemoryRevision((revision) => revision + 1);
    setMemoryError(aiEngine.storageError);
  }

  function runAutonomyTick() {
    const tick = aiEngine.autonomyTick();
    setAiReply(
      tick.acted && tick.action
        ? `Otonomi lokal: ${tick.action.note}`
        : 'Tik la pa chwazi yon aksyon (pwobabilite a se 2%).',
    );
    if (tick.acted && tick.expressions) applyExpressionCue(tick.expressions);
    setMemoryRevision((revision) => revision + 1);
    setMemoryError(aiEngine.storageError);
  }

  function clearAvatarMemory() {
    aiEngine.clearMemory();
    setAiReply('Memwa lokal avatar sa a efase.');
    setMemoryRevision((revision) => revision + 1);
    setMemoryError(aiEngine.storageError);
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setErrorMessage('Navigatè a pa ka louvri WebGL pou Studio 3D a.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b0e14');
    scene.fog = new THREE.FogExp2('#0b0e14', 0.035);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.environmentIntensity = 0.9;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      35,
      (container.clientWidth || 800) / (container.clientHeight || 600),
      0.05,
      100,
    );
    camera.position.set(0, 1.45, 3.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.05, 0);
    controls.minDistance = 0.45;
    controls.maxDistance = 9;
    controls.update();

    scene.add(new THREE.HemisphereLight('#d7e5ff', '#171824', 1.1));
    const keyLight = new THREE.DirectionalLight('#fff5e8', 2.2);
    keyLight.position.set(2.5, 4, 3);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -1;
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight('#9bc4ff', 0.9);
    fillLight.position.set(-3, 2, 2);
    scene.add(fillLight);
    const rimLight = new THREE.SpotLight('#8faeff', 15, 14, Math.PI / 5, 0.5);
    rimLight.position.set(0, 3.2, -2.5);
    scene.add(rimLight);

    const floorGeometry = new THREE.CircleGeometry(8, 64);
    const floorMaterial = new THREE.MeshPhysicalMaterial({
      color: '#10141c',
      roughness: 0.35,
      metalness: 0.22,
      clearcoat: 0.25,
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const fallback = createFallbackRig(activeAvatar);
    let activeModel: THREE.Object3D | null = fallback.root;
    let activeVrm: VRM | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let activeAction: THREE.AnimationAction | null = null;
    let actions = new Map<string, THREE.AnimationAction>();
    let morphMeshes: THREE.Mesh[] = [];
    let bonesMap: Record<string, THREE.Bone> = fallback.bones;
    let fallbackLegs = fallback.legBones;
    let fallbackArms = fallback.armBones;
    let skeletonHelper: THREE.SkeletonHelper | null = null;
    let wireframeMode = false;
    let requestGeneration = 0;
    let disposed = false;
    let objectUrls: string[] = [];
    let targetCameraPosition = new THREE.Vector3(0, 1.45, 3.2);
    let targetLookAt = new THREE.Vector3(0, 1.05, 0);
    let targetHeadYaw = 0;
    const clock = new THREE.Clock();

    const applyShadowAndMaterials = (model: THREE.Object3D) => {
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if (material instanceof THREE.MeshStandardMaterial) material.envMapIntensity = 1;
          setMaterialWireframe(material, wireframeMode);
        });
      });
    };

    const createSkeletonHelper = (model: THREE.Object3D) => {
      if (skeletonHelper) {
        scene.remove(skeletonHelper);
        skeletonHelper.geometry.dispose();
        const helperMaterial = skeletonHelper.material;
        (Array.isArray(helperMaterial) ? helperMaterial : [helperMaterial]).forEach((material) =>
          material.dispose(),
        );
      }
      skeletonHelper = new THREE.SkeletonHelper(model);
      skeletonHelper.visible = skeletonVisible;
      scene.add(skeletonHelper);
    };

    const clearActiveModel = () => {
      if (skeletonHelper) {
        scene.remove(skeletonHelper);
        skeletonHelper.geometry.dispose();
        const helperMaterial = skeletonHelper.material;
        (Array.isArray(helperMaterial) ? helperMaterial : [helperMaterial]).forEach((material) =>
          material.dispose(),
        );
        skeletonHelper = null;
      }
      if (activeModel) {
        scene.remove(activeModel);
        disposeObject(activeModel);
      }
      mixer?.stopAllAction();
      activeVrm = null;
      mixer = null;
      activeAction = null;
      actions = new Map();
      morphMeshes = [];
      bonesMap = {};
      fallbackLegs = [];
      fallbackArms = [];
      activeModel = null;
    };

    const installLoadedModel = (
      modelRoot: THREE.Object3D,
      clips: THREE.AnimationClip[],
      vrm: VRM | undefined,
      modelName: string,
    ) => {
      clearActiveModel();
      const model = vrm?.scene ?? modelRoot;
      activeVrm = vrm ?? null;
      model.traverse((object) => {
        if (object instanceof THREE.Bone) bonesMap[object.name.toLowerCase()] = object;
        if (
          object instanceof THREE.Mesh &&
          object.morphTargetDictionary &&
          object.morphTargetInfluences
        ) {
          morphMeshes.push(object);
        }
      });

      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = size.y > 0 ? 1.75 / size.y : 1;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
      applyShadowAndMaterials(model);
      activeModel = model;
      scene.add(model);
      createSkeletonHelper(model);

      if (clips.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        actions = new Map();
        const options = clips.map((clip, index) => {
          const label = clip.name || `Animasyon ${index + 1}`;
          const value = `${index}:${label}`;
          actions.set(value, mixer!.clipAction(clip));
          return { value, label };
        });
        setAnimations(options);
        setAnimationState(options[0].value);
        activeAction = actions.get(options[0].value) ?? null;
        activeAction?.play();
      } else {
        setAnimations([{ value: 'idle', label: 'Idle (Respirasyon)' }]);
        setAnimationState('idle');
      }

      const morphCount = morphMeshes.reduce(
        (total, mesh) => total + Object.keys(mesh.morphTargetDictionary || {}).length,
        0,
      );
      setMorphAvailable(morphCount > 0 || Boolean(vrm?.expressionManager));
      setSmile(0);
      setJaw(0);
      setBlink(0);
      setStatus(
        `${modelName} chaje · ${Object.keys(bonesMap).length} zo · ${morphCount} blendshape${vrm ? ' · VRM' : ''}`,
      );
    };

    scene.add(fallback.root);
    createSkeletonHelper(fallback.root);

    if (activeAvatar.modelUrl) {
      const generation = ++requestGeneration;
      const loader = new GLTFLoader();
      loader.register((parser) => new VRMLoaderPlugin(parser));
      setLoading(true);
      setStatus(`Ap chaje modèl ofisyèl ${activeAvatar.displayName}...`);
      loader.load(
        activeAvatar.modelUrl,
        (gltf) => {
          if (disposed || generation !== requestGeneration) {
            if (gltf.userData.vrm) {
              VRMUtils.deepDispose((gltf.userData.vrm as VRM).scene);
            } else {
              disposeObject(gltf.scene);
            }
            return;
          }
          installLoadedModel(
            gltf.scene,
            gltf.animations,
            gltf.userData.vrm as VRM | undefined,
            activeAvatar.displayName,
          );
          setLoading(false);
        },
        undefined,
        (error) => {
          if (generation !== requestGeneration) return;
          setErrorMessage(
            error instanceof Error ? error.message : 'Modèl ofisyèl la pa t kapab chaje.',
          );
          setStatus('Modèl fallback la toujou disponib.');
          setLoading(false);
        },
      );
    }

    actionsRef.current = {
      loadFiles: (fileList) => {
        if (!fileList?.length) return;
        const files = Array.from(fileList);
        const modelFile = files.find((file) => /\.(glb|gltf|vrm)$/i.test(file.name));
        if (!modelFile) {
          setErrorMessage('Chwazi yon fichye .GLB, .GLTF oswa .VRM.');
          return;
        }

        const generation = ++requestGeneration;
        const urls = new Map<string, string>();
        const currentObjectUrls = files.map((file) => {
          const url = URL.createObjectURL(file);
          urls.set(file.name, url);
          if (file.webkitRelativePath) urls.set(file.webkitRelativePath, url);
          return url;
        });
        objectUrls.push(...currentObjectUrls);
        setLoading(true);
        setErrorMessage('');
        setStatus(`Ap chaje ${modelFile.name}...`);

        void (async () => {
          try {
            const extension = modelFile.name.split('.').pop()?.toLowerCase();
            if (extension === 'gltf') {
              const document = JSON.parse(await modelFile.text()) as {
                buffers?: { uri?: string }[];
                images?: { uri?: string }[];
              };
              const referencedFiles = [
                ...(document.buffers ?? []),
                ...(document.images ?? []),
              ]
                .map((resource) => resource.uri)
                .filter(
                  (uri): uri is string =>
                    Boolean(uri) && !uri!.startsWith('data:') && !/^https?:/i.test(uri!),
                );
              const missingFiles = referencedFiles.filter((uri) => {
                const decoded = decodeURIComponent(uri).replace(/^\.\//, '');
                return !urls.has(decoded) && !urls.has(decoded.split('/').pop() || '');
              });
              if (missingFiles.length > 0) {
                throw new Error('Pou .GLTF, chwazi fichye a ansanm ak tout tekstir/buffer li yo; oswa itilize yon .GLB.');
              }
            }

            const manager = new THREE.LoadingManager();
            manager.setURLModifier((url) => {
              if (/^(blob:|data:|https?:)/i.test(url)) return url;
              const decoded = decodeURIComponent(url).replace(/^\.\//, '');
              return urls.get(decoded) || urls.get(decoded.split('/').pop() || '') || url;
            });
            const loader = new GLTFLoader(manager);
            loader.register((parser) => new VRMLoaderPlugin(parser));
            const gltf = await loader.parseAsync(await modelFile.arrayBuffer(), '');
            if (disposed || generation !== requestGeneration) {
              if (gltf.userData.vrm) {
                VRMUtils.deepDispose((gltf.userData.vrm as VRM).scene);
              } else {
                disposeObject(gltf.scene);
              }
              return;
            }

            const vrm = gltf.userData.vrm as VRM | undefined;
            installLoadedModel(gltf.scene, gltf.animations, vrm, modelFile.name);
          } catch (error) {
            if (generation === requestGeneration) {
              setErrorMessage(error instanceof Error ? error.message : 'Chajman modèl la echwe.');
              setStatus('Modèl anvan an toujou disponib.');
            }
          } finally {
            currentObjectUrls.forEach((url) => URL.revokeObjectURL(url));
            objectUrls = objectUrls.filter((url) => !currentObjectUrls.includes(url));
            if (generation === requestGeneration) setLoading(false);
          }
        })();
      },
      setCamera: (preset) => {
        setCameraPreset(preset);
        if (preset === 'full') {
          targetCameraPosition.set(0, 1.45, 3.2);
          targetLookAt.set(0, 1.05, 0);
        } else if (preset === 'face') {
          targetCameraPosition.set(0, 1.66, 0.78);
          targetLookAt.set(0, 1.62, 0);
        } else {
          targetCameraPosition.set(2.4, 1.35, 1.2);
          targetLookAt.set(0, 1.05, 0);
        }
      },
      setAnimation: (value) => {
        setAnimationState(value);
        const next = actions.get(value);
        if (!next || next === activeAction) return;
        next.reset().fadeIn(0.3).play();
        activeAction?.fadeOut(0.3);
        activeAction = next;
      },
      setMorph: (control, value) => {
        const patterns =
          control === 'smile'
            ? ['smile', 'mouthsmile']
            : control === 'jaw'
              ? ['jawopen', 'mouthopen', 'viseme_aa']
              : ['eyeblink', 'blink'];
        morphMeshes.forEach((mesh) => {
          const dictionary = mesh.morphTargetDictionary || {};
          Object.keys(dictionary).forEach((name) => {
            if (patterns.some((pattern) => name.toLowerCase().includes(pattern))) {
              const index = dictionary[name];
              if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[index] = value;
            }
          });
        });
        if (activeVrm?.expressionManager) {
          const expression =
            control === 'smile' ? 'happy' : control === 'jaw' ? 'aa' : 'blink';
          activeVrm.expressionManager.setValue(expression, value);
        }
      },
      setHeadYaw: (value) => {
        targetHeadYaw = value;
      },
      showSkeleton: (show) => {
        setSkeletonVisible(show);
        if (skeletonHelper) skeletonHelper.visible = show;
      },
      setWireframe: (enabled) => {
        wireframeMode = enabled;
        setWireframeState(enabled);
        activeModel?.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => setMaterialWireframe(material, enabled));
        });
      },
    };

    const resizeObserver = new ResizeObserver(() => {
      const width = container.clientWidth || 800;
      const height = container.clientHeight || 600;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    const animate = () => {
      if (disposed) return;
      frameId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const time = clock.getElapsedTime();
      if (mixer) {
        mixer.update(delta);
      } else {
        if (bonesMap.spine) bonesMap.spine.rotation.x = Math.sin(time * 1.4) * 0.018;
        fallbackLegs.forEach((bone, index) => {
          bone.rotation.z = Math.sin(time * 0.65 + index) * 0.008;
        });
        fallbackArms.forEach((bone, index) => {
          bone.rotation.z = Math.sin(time * 0.8 + index * 0.6) * 0.015;
        });
      }
      if (bonesMap.head) {
        bonesMap.head.rotation.y = THREE.MathUtils.lerp(
          bonesMap.head.rotation.y,
          targetHeadYaw + Math.sin(time * 0.7) * 0.08,
          0.08,
        );
      }
      activeVrm?.update(delta);
      camera.position.lerp(targetCameraPosition, 0.08);
      controls.target.lerp(targetLookAt, 0.08);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      requestGeneration++;
      cancelAnimationFrame(frameId);
      actionsRef.current = {};
      resizeObserver.disconnect();
      controls.dispose();
      clearActiveModel();
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      scene.remove(floor);
      floorGeometry.dispose();
      floorMaterial.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [activeAvatar]);

  const onMorphChange = (control: MorphControl, value: number) => {
    if (control === 'smile') setSmile(value);
    if (control === 'jaw') setJaw(value);
    if (control === 'blink') setBlink(value);
    actionsRef.current.setMorph?.(control, value);
  };

  return (
    <div className="relative h-[calc(100vh-64px)] min-h-[560px] w-full overflow-hidden bg-[#090710]">
      <div ref={mountRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#080a10]/45 via-transparent to-transparent" />

      <aside className="absolute left-3 top-3 z-10 flex max-h-[calc(100%-24px)] w-[min(320px,calc(100%-24px))] flex-col gap-3 overflow-y-auto rounded-2xl border border-white/10 bg-[#0B0E15]/90 p-4 text-[#E8EDF5] shadow-2xl backdrop-blur-md sm:left-5 sm:top-5">
        <div className="flex items-center gap-2 text-xs tracking-[0.08em]">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#22c55e]" />
          <strong>STUDIO HUMAIN 3D</strong>
          <span className="ml-auto rounded-md border border-blue-400/30 bg-blue-400/10 px-1.5 py-0.5 text-[9px] text-blue-200">
            PBR · RIG · VRM
          </span>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          {canManageAvatars && (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-blue-300/30 bg-blue-500/20 px-3 py-2.5 text-xs font-medium text-blue-100 transition hover:bg-blue-500/30">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Preview GLB / GLTF / VRM
              <input
                type="file"
                accept=".glb,.gltf,.vrm"
                multiple
                className="hidden"
                onChange={(event) => {
                  actionsRef.current.loadFiles?.(event.currentTarget.files);
                  event.currentTarget.value = '';
                }}
              />
            </label>
          )}
          <p aria-live="polite" className="text-[11px] leading-relaxed text-slate-400">{status}</p>
          {errorMessage && (
            <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
              {errorMessage}
            </p>
          )}
          {canManageAvatars && (
            <p className="text-[10px] text-slate-500">Preview fichye yo rete lokal; sèvi ak Admin pou mete modèl ofisyèl la.</p>
          )}
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <label htmlFor="studio-avatar" className="text-[10px] uppercase tracking-[0.08em] text-slate-400">
            Avatar aktif · memwa apa pou chak avatar
          </label>
          <select
            id="studio-avatar"
            value={activeAvatar.id}
            onChange={(event) => setSelectedAvatarId(event.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#172030] px-2.5 py-2 text-xs text-white"
          >
            {studioAvatars.map((option) => (
              <option key={option.id} value={option.id}>
                {option.displayName} · {option.hairStyle}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-slate-500">
            Repons senp lokal; 30% se yon paramèt simulation, se pa yon mezi IQ.
          </p>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <label htmlFor="studio-chat" className="text-[10px] uppercase tracking-[0.08em] text-slate-400">
            Pale ak avatar la
          </label>
          <form
            className="flex gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage();
            }}
          >
            <input
              id="studio-chat"
              type="text"
              maxLength={500}
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              placeholder="Ekri yon mesaj oswa yon evènman..."
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0d131f] px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              aria-label="Voye mesaj"
              className="inline-flex items-center justify-center rounded-lg border border-blue-300/30 bg-blue-500/30 px-3 text-blue-100 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
          {aiReply && (
            <p aria-live="polite" className="rounded-lg border border-white/10 bg-[#0a0f18] p-2 text-[11px] leading-relaxed text-slate-200">
              {aiReply}
            </p>
          )}
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-pressed={autonomyEnabled}
              onClick={() => setAutonomyEnabled((enabled) => !enabled)}
              className={`flex-1 rounded-lg border px-2 py-2 text-[10px] ${
                autonomyEnabled
                  ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                  : 'border-white/10 bg-[#172030] text-slate-300'
              }`}
            >
              Otonomi lokal: {autonomyEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={runAutonomyTick}
              className="rounded-lg border border-white/10 bg-[#172030] px-2 py-2 text-[10px] text-slate-300"
            >
              Fè tik 2%
            </button>
          </div>
          <p className="text-[10px] text-slate-500">
            Lè ON, yon tik fèt chak 15 segonn. Se sèlman ekspresyon/jès lokal; pa gen mesaj otomatik.
          </p>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400">
              Memwa lokal · kout tèm, epizodik, semantik
            </p>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Efase memwa lokal ${activeAvatar.displayName} lan?`)) {
                  clearAvatarMemory();
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[9px] text-slate-400 hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              Efase
            </button>
          </div>
          {memoryError && (
            <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-2 text-[10px] text-rose-200">
              {memoryError}
            </p>
          )}
          <pre className="max-h-40 overflow-auto rounded-lg border border-white/10 bg-[#0a0f18] p-2 text-[9px] leading-relaxed text-slate-300">
            {memoryView}
          </pre>
          <p className="text-[10px] text-slate-500">
            Konvèsasyon sa a rete nan navigatè a sou aparèy sa a; li pa voye sou sèvè a.
          </p>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400">Kamera</p>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              ['full', 'Kò konplè'],
              ['face', 'Vizaj'],
              ['side', 'Pwofil'],
            ] as const).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => actionsRef.current.setCamera?.(preset)}
                className={`rounded-lg border px-2 py-2 text-[10px] transition ${
                  cameraPreset === preset
                    ? 'border-blue-300 bg-blue-500/80 text-white'
                    : 'border-white/10 bg-[#172030] text-slate-300 hover:bg-[#223047]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <label htmlFor="studio-animation" className="text-[10px] uppercase tracking-[0.08em] text-slate-400">
            Animasyon / Poz
          </label>
          <select
            id="studio-animation"
            value={animation}
            onChange={(event) => actionsRef.current.setAnimation?.(event.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#172030] px-2.5 py-2 text-xs text-white"
          >
            {animations.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5 border-t border-white/10 pt-3">
          <p className="text-[10px] uppercase tracking-[0.08em] text-slate-400">Ekspresyon / Blendshapes</p>
          {([
            ['Souri', smile, 'smile'],
            ['Bouch / Lip-sync', jaw, 'jaw'],
            ['Kligne je', blink, 'blink'],
          ] as const).map(([label, value, control]) => (
            <label key={control} className="flex items-center justify-between gap-2 text-[11px]">
              <span>{label}</span>
              <input
                aria-label={label}
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={value}
                disabled={!morphAvailable}
                onChange={(event) => onMorphChange(control, Number(event.target.value))}
                className="w-36 accent-blue-400 disabled:opacity-40"
              />
            </label>
          ))}
          {!morphAvailable && (
            <p className="text-[10px] text-slate-500">Chaje yon modèl ki gen blendshapes pou itilize kontwòl sa yo.</p>
          )}
        </div>

        <div className="flex gap-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => actionsRef.current.showSkeleton?.(!skeletonVisible)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[10px] ${
              skeletonVisible ? 'border-blue-300 bg-blue-500/70 text-white' : 'border-white/10 bg-[#172030] text-slate-300'
            }`}
          >
            <Waypoints className="h-3.5 w-3.5" />
            Wè rig
          </button>
          <button
            type="button"
            onClick={() => actionsRef.current.setWireframe?.(!wireframe)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[10px] ${
              wireframe ? 'border-blue-300 bg-blue-500/70 text-white' : 'border-white/10 bg-[#172030] text-slate-300'
            }`}
          >
            {wireframe ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            Wireframe
          </button>
        </div>

        <div className="flex items-center gap-1.5 border-t border-white/10 pt-2 text-[10px] text-slate-500">
          <Camera className="h-3 w-3" />
          {activeAvatar.displayName} · trennen pou vire, scroll pou zoom
        </div>
      </aside>
    </div>
  );
}
