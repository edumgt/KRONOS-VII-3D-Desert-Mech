'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import MechViewport, {
  AnatomyActionKey,
  ClinicalTelemetrySnapshot,
} from '@/components/MechViewport';
import ControlDock from '@/components/ControlDock';
import { CameraMode, LightingPreset } from '@/lib/scene/cameraRig';
import { AnatomyInputState, createEmptyInput } from '@/lib/scene/mechController';
import { AnatomyLayerId, getAnatomyLayerConfig } from '@/lib/scene/mechStyles';

export default function HomePage() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1.0);
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit360');
  const [lighting, setLighting] = useState<LightingPreset>('clinical');
  const [anatomyLayer, setAnatomyLayer] = useState<AnatomyLayerId>('skin');
  const [resetTrigger, setResetTrigger] = useState(0);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [telemetry, setTelemetry] = useState<ClinicalTelemetrySnapshot>({
    azimuthDeg: 13,
    distanceM: 3.25,
    posX: 0,
    posY: 0,
    posZ: 0,
    speedMs: 0,
    grounded: true,
    activeAction: '해부학적 자세',
  });

  const virtualInputRef = useRef<AnatomyInputState>(createEmptyInput());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyP') {
        setIsPlaying((prev) => !prev);
      } else if (e.key === 'h' || e.key === 'H') {
        setIsCollapsed((prev) => !prev);
      }
    };
    const clearVirtualInput = () => {
      const inp = virtualInputRef.current;
      (Object.keys(inp) as AnatomyActionKey[]).forEach((k) => {
        inp[k] = false;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', clearVirtualInput);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', clearVirtualInput);
    };
  }, []);

  const handleActionHold = useCallback((action: AnatomyActionKey, active: boolean) => {
    virtualInputRef.current[action] = active;
  }, []);

  const handleUserDragStart = useCallback(() => {
    setCameraMode('free');
  }, []);

  const handleSelectCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    if (mode === 'orbit360') {
      setIsPlaying(true);
    }
  }, []);

  const handleResetOrbit = useCallback(() => {
    setCameraMode('orbit360');
    setIsPlaying(true);
    setResetTrigger((n) => n + 1);
  }, []);

  const activeLayer = getAnatomyLayerConfig(anatomyLayer);
  const isLightBackdrop = lighting === 'surgical';

  return (
    <main
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#1b232e]"
      data-camera-mode={cameraMode}
      data-orbit-playing={String(isPlaying)}
      data-anatomy-layer={anatomyLayer}
      data-lighting={lighting}
      data-azimuth={telemetry.azimuthDeg}
      data-subject-x={telemetry.posX}
      data-subject-y={telemetry.posY}
      data-subject-z={telemetry.posZ}
      data-subject-action={telemetry.activeAction}
      data-grounded={String(telemetry.grounded)}
    >
      <MechViewport
        isPlaying={isPlaying}
        speed={speed}
        cameraMode={cameraMode}
        lighting={lighting}
        anatomyLayer={anatomyLayer}
        resetTrigger={resetTrigger}
        virtualInputRef={virtualInputRef}
        onUserDragStart={handleUserDragStart}
        onTelemetryUpdate={setTelemetry}
      />

      {/* Minimal Clinical Header */}
      <header className="fixed top-4 left-5 z-10 pointer-events-none">
        <h1
          className={`text-lg sm:text-xl font-semibold tracking-tight ${
            isLightBackdrop
              ? 'text-slate-900 [text-shadow:0_1px_4px_rgba(255,255,255,0.6)]'
              : 'text-slate-50 [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]'
          }`}
        >
          인체 해부학 3D · {activeLayer.label}
        </h1>
        <p
          className={`text-xs ${
            isLightBackdrop
              ? 'text-slate-700'
              : 'text-slate-300 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]'
          }`}
        >
          {activeLayer.subtitle} · 178 cm 성인 표준 모델
        </p>
      </header>

      {/* Quiet Clinical Measurement Readout */}
      <aside
        aria-label="임상 시점 및 관절 상태"
        className="fixed top-4 right-5 z-10 pointer-events-none text-right hidden sm:block"
      >
        <div
          data-testid="azimuth-readout"
          className={`font-mono-tabular text-xs font-medium ${
            isLightBackdrop
              ? 'text-slate-900'
              : 'text-slate-100 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]'
          }`}
        >
          방위각 {String(telemetry.azimuthDeg).padStart(3, '0')}° · 거리{' '}
          {telemetry.distanceM.toFixed(2)}m · {telemetry.speedMs.toFixed(1)}m/s ·{' '}
          {telemetry.activeAction}
        </div>
        <div
          className={`text-[11px] ${
            isLightBackdrop ? 'text-slate-700' : 'text-slate-300/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]'
          }`}
        >
          WASD 보행 · Q/E 상지 거상 · Z/C 전방 뻗기 · 1/2 슬관절 굴곡 · X 스쿼트 · P 회전 · H 숨김
        </div>
      </aside>

      <ControlDock
        isPlaying={isPlaying}
        onTogglePlay={() => {
          if (cameraMode !== 'orbit360') {
            setCameraMode('orbit360');
            setIsPlaying(true);
          } else {
            setIsPlaying((p) => !p);
          }
        }}
        speed={speed}
        onSelectSpeed={(s) => {
          setSpeed(s);
          if (cameraMode !== 'orbit360') {
            setCameraMode('orbit360');
          }
          setIsPlaying(true);
        }}
        cameraMode={cameraMode}
        onSelectCameraMode={handleSelectCameraMode}
        lighting={lighting}
        onSelectLighting={setLighting}
        anatomyLayer={anatomyLayer}
        onSelectAnatomyLayer={setAnatomyLayer}
        onResetOrbit={handleResetOrbit}
        onActionHold={handleActionHold}
        activeActionLabel={telemetry.activeAction}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((c) => !c)}
      />
    </main>
  );
}
