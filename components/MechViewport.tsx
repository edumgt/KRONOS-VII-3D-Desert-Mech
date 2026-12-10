'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  DEFAULT_CLINICAL_CAMERA,
  LightingPreset,
  advanceOrbitAngle,
  computeCameraPose,
  normalizeAzimuthDeg,
} from '@/lib/scene/cameraRig';
import {
  AnatomyInputState,
  createEmptyInput,
  createInitialHumanState,
  stepHumanKinematics,
} from '@/lib/scene/mechController';
import { createMedicalMaterialLibrary } from '@/lib/scene/proceduralMaterials';
import { AnatomyLayerId } from '@/lib/scene/mechStyles';
import { buildMedicalHuman } from '@/lib/scene/buildMedicalHuman';
import { buildMedicalStudio, studioFloorHeightAt } from '@/lib/scene/buildMedicalStudio';

export type AnatomyActionKey = keyof AnatomyInputState;

export interface ClinicalTelemetrySnapshot {
  azimuthDeg: number;
  distanceM: number;
  posX: number;
  posY: number;
  posZ: number;
  speedMs: number;
  grounded: boolean;
  activeAction: string;
}

interface MechViewportProps {
  isPlaying: boolean;
  speed: number;
  cameraMode: CameraMode;
  lighting: LightingPreset;
  anatomyLayer: AnatomyLayerId;
  resetTrigger: number;
  virtualInputRef: React.MutableRefObject<AnatomyInputState>;
  onUserDragStart: () => void;
  onTelemetryUpdate: (snapshot: ClinicalTelemetrySnapshot) => void;
}

// Reusable scratch vectors allocated once at module scope
const _targetVec = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _mergedInput = createEmptyInput();

function mapCodeToAction(code: string): AnatomyActionKey | null {
  switch (code) {
    case 'KeyW':
    case 'ArrowUp':
      return 'forward';
    case 'KeyS':
    case 'ArrowDown':
      return 'backward';
    case 'KeyA':
    case 'ArrowLeft':
      return 'turnLeft';
    case 'KeyD':
    case 'ArrowRight':
      return 'turnRight';
    case 'Space':
      return 'jump';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'sprint';
    case 'KeyX':
    case 'ControlLeft':
      return 'crouch';
    case 'KeyQ':
      return 'raiseLeftArm';
    case 'KeyE':
      return 'raiseRightArm';
    case 'KeyZ':
      return 'reachLeftArm';
    case 'KeyC':
      return 'reachRightArm';
    case 'Digit1':
      return 'flexLeftLeg';
    case 'Digit2':
      return 'flexRightLeg';
    default:
      return null;
  }
}

function describeActiveAction(
  input: AnatomyInputState,
  grounded: boolean,
  moveSpeed: number,
): string {
  if (!grounded) return '수직 도약';
  if (input.flexLeftLeg || input.flexRightLeg) return '고관절·슬관절 굴곡';
  if (input.reachLeftArm || input.reachRightArm) return '상지 전방 뻗기';
  if (input.raiseLeftArm || input.raiseRightArm) return '견관절 외전·거상';
  if (input.crouch) return '스쿼트 자세';
  if (Math.abs(moveSpeed) > 1.2) return input.sprint ? '속보 보행' : '표준 보행';
  if (input.turnLeft || input.turnRight) return '체간 회전';
  return '해부학적 자세';
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export default function MechViewport({
  isPlaying,
  speed,
  cameraMode,
  lighting,
  anatomyLayer,
  resetTrigger,
  virtualInputRef,
  onUserDragStart,
  onTelemetryUpdate,
}: MechViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    isPlaying,
    speed,
    cameraMode,
    lighting,
    anatomyLayer,
    onUserDragStart,
    onTelemetryUpdate,
  });
  useEffect(() => {
    propsRef.current = {
      isPlaying,
      speed,
      cameraMode,
      lighting,
      anatomyLayer,
      onUserDragStart,
      onTelemetryUpdate,
    };
  }, [isPlaying, speed, cameraMode, lighting, anatomyLayer, onUserDragStart, onTelemetryUpdate]);

  const sceneHooksRef = useRef<{
    applyLighting?: (preset: LightingPreset) => void;
    applyLayer?: (layerId: AnatomyLayerId) => void;
    resetOrbit?: () => void;
    notifyModeChange?: (mode: CameraMode) => void;
  }>({});

  useEffect(() => {
    sceneHooksRef.current.applyLighting?.(lighting);
  }, [lighting]);

  useEffect(() => {
    sceneHooksRef.current.applyLayer?.(anatomyLayer);
  }, [anatomyLayer]);

  useEffect(() => {
    sceneHooksRef.current.notifyModeChange?.(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    if (resetTrigger > 0) {
      sceneHooksRef.current.resetOrbit?.();
    }
  }, [resetTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const getSafeSize = () => {
      const rawW =
        container.clientWidth || window.innerWidth || document.documentElement.clientWidth;
      const rawH =
        container.clientHeight || window.innerHeight || document.documentElement.clientHeight;
      return {
        width: Math.max(rawW || 1280, 64),
        height: Math.max(rawH || 720, 64),
      };
    };

    const { width, height } = getSafeSize();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false });
      } catch {
        queueMicrotask(() => setContextLost(true));
        return;
      }
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.setAttribute('data-testid', 'anatomy-webgl-canvas');
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    // Scene & Natural Anatomical Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      DEFAULT_CLINICAL_CAMERA.fovDeg,
      width / height,
      0.2,
      260,
    );
    scene.add(camera);

    let envTarget: THREE.WebGLRenderTarget | null = null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch {
      envTarget = null;
    }

    // Calibrated Three-Point Medical Studio Lighting (1 shadow-casting key light)
    const keyLight = new THREE.DirectionalLight(0xfff6ec, 2.75);
    keyLight.position.set(20, 26, 22);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 75;
    const d = 14;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdce8f5, 0x334155, 1.12);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xbbe0f7, 1.25);
    rimLight.position.set(-22, 16, -20);
    scene.add(rimLight);

    // Build Pure Medical Materials, Layered Human Body & Clinical Examination Studio
    const mats = createMedicalMaterialLibrary(renderer, isSoftwareGl);
    const human = buildMedicalHuman(mats);
    human.setLayer(propsRef.current.anatomyLayer);
    scene.add(human.group);

    const studio = buildMedicalStudio(mats);
    scene.add(studio.group);
    studio.setLighting(propsRef.current.lighting, scene, keyLight, hemiLight, rimLight);

    // Kinematics & Keyboard Listeners
    const simState = createInitialHumanState();
    simState.y = studioFloorHeightAt();
    const keyboardInput = createEmptyInput();
    let queuedJump = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const action = mapCodeToAction(e.code);
      if (action) {
        if (e.code === 'Space' || e.code.startsWith('Arrow')) {
          e.preventDefault();
        }
        keyboardInput[action] = true;
        if (action === 'jump') {
          queuedJump = true;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const action = mapCodeToAction(e.code);
      if (action) {
        keyboardInput[action] = false;
      }
    };
    const onWindowBlur = () => {
      (Object.keys(keyboardInput) as AnatomyActionKey[]).forEach((k) => {
        keyboardInput[k] = false;
      });
      queuedJump = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    // Clinical OrbitControls (close detail zoom down to 6u = 60cm)
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 6.0;
    controls.maxDistance = 56.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minPolarAngle = 0.08;
    controls.target.set(0, DEFAULT_CLINICAL_CAMERA.targetY, 0);

    let orbitAngle = 0.22;
    const initialPose = computeCameraPose(
      propsRef.current.cameraMode,
      orbitAngle,
      studioFloorHeightAt,
      DEFAULT_CLINICAL_CAMERA,
      simState,
    );
    camera.position.set(initialPose.x, initialPose.y, initialPose.z);
    camera.lookAt(initialPose.targetX, initialPose.targetY, initialPose.targetZ);
    controls.update();

    let transitionAlpha = 1;
    let lastUserDragging = false;

    const handleControlStart = () => {
      lastUserDragging = true;
      if (propsRef.current.cameraMode !== 'free') {
        propsRef.current.onUserDragStart();
      }
    };
    const handleControlEnd = () => {
      lastUserDragging = false;
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('end', handleControlEnd);

    sceneHooksRef.current.applyLighting = (preset: LightingPreset) => {
      studio.setLighting(preset, scene, keyLight, hemiLight, rimLight);
    };
    sceneHooksRef.current.applyLayer = (layerId: AnatomyLayerId) => {
      human.setLayer(layerId);
    };
    sceneHooksRef.current.notifyModeChange = (mode: CameraMode) => {
      if (mode !== 'free') {
        transitionAlpha = 0;
      }
    };
    sceneHooksRef.current.resetOrbit = () => {
      orbitAngle = 0.22;
      Object.assign(simState, createInitialHumanState());
      simState.y = studioFloorHeightAt();
      transitionAlpha = 0;
    };

    let disposed = false;
    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w < 2 || h < 2) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;
    let frameId = 0;
    let lastTelemetryPush = -1;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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
      const nowMs = performance.now();
      const delta = Math.min((nowMs - lastTimeMs) / 1000, 0.5);
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;
      const { isPlaying: playing, speed: spd, cameraMode: mode } = propsRef.current;

      const vInput = virtualInputRef.current;
      (Object.keys(_mergedInput) as AnatomyActionKey[]).forEach((k) => {
        _mergedInput[k] = keyboardInput[k] || vInput[k];
      });
      if (queuedJump) {
        _mergedInput.jump = true;
        queuedJump = false;
      }

      stepHumanKinematics(simState, _mergedInput, delta, studioFloorHeightAt);
      human.applyPose(simState, elapsed, 0);

      if (mode !== 'free' && !lastUserDragging) {
        if (mode === 'orbit360') {
          orbitAngle = advanceOrbitAngle(orbitAngle, delta, spd, playing, DEFAULT_CLINICAL_CAMERA);
        }
        const pose = computeCameraPose(
          mode,
          orbitAngle,
          studioFloorHeightAt,
          DEFAULT_CLINICAL_CAMERA,
          simState,
        );
        _desiredPos.set(pose.x, pose.y, pose.z);
        _targetVec.set(pose.targetX, pose.targetY, pose.targetZ);

        const dampFactor = transitionAlpha < 0.99 ? 1 - Math.exp(-6.5 * delta) : 1.0;
        if (transitionAlpha < 0.99) {
          camera.position.lerp(_desiredPos, dampFactor);
          controls.target.lerp(_targetVec, dampFactor);
          if (camera.position.distanceTo(_desiredPos) < 0.12) {
            transitionAlpha = 1;
          }
        } else {
          camera.position.copy(_desiredPos);
          controls.target.copy(_targetVec);
        }
        camera.lookAt(controls.target);
        controls.update();
      } else {
        controls.update();
        if (camera.position.y < 0.5) {
          camera.position.y = 0.5;
        }
      }

      if (elapsed - lastTelemetryPush >= 0.12) {
        lastTelemetryPush = elapsed;
        const az = normalizeAzimuthDeg(
          Math.atan2(camera.position.x - simState.x, camera.position.z - simState.z),
        );
        const dist = Math.hypot(
          camera.position.x - controls.target.x,
          camera.position.z - controls.target.z,
        );
        propsRef.current.onTelemetryUpdate({
          azimuthDeg: Math.round(az),
          distanceM: Number((dist * 0.1).toFixed(2)),
          posX: Number((simState.x * 0.1).toFixed(2)),
          posY: Number((simState.y * 0.1).toFixed(2)),
          posZ: Number((simState.z * 0.1).toFixed(2)),
          speedMs: Number((Math.abs(simState.moveSpeed) * 0.1).toFixed(1)),
          grounded: simState.grounded,
          activeAction: describeActiveAction(_mergedInput, simState.grounded, simState.moveSpeed),
        });
      }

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
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('end', handleControlEnd);
      controls.dispose();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      human.dispose();
      studio.dispose();
      mats.dispose();
      envTarget?.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [virtualInputRef]);

  if (contextLost) {
    return (
      <div className="fixed inset-0 w-full h-full flex items-center justify-center bg-[#1b232e] text-slate-200 p-6">
        <div className="max-w-md text-center space-y-3 border border-slate-700 bg-slate-900/90 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white">3D WebGL 렌더링을 시작할 수 없습니다</h2>
          <p className="text-sm text-slate-400">
            현재 브라우저 세션에서 하드웨어 또는 소프트웨어 WebGL 컨텍스트가 비활성화되어 있습니다.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="anatomy-viewport-container"
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#1b232e]"
    />
  );
}
