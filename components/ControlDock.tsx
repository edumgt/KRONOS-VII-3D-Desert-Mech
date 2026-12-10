'use client';

import React from 'react';
import {
  Activity,
  Camera,
  ChevronDown,
  ChevronUp,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { CameraMode, LightingPreset } from '@/lib/scene/cameraRig';
import { ANATOMY_LAYER_LIST, AnatomyLayerId } from '@/lib/scene/mechStyles';
import { AnatomyActionKey } from './MechViewport';

export interface ControlDockProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  speed: number;
  onSelectSpeed: (speed: number) => void;
  cameraMode: CameraMode;
  onSelectCameraMode: (mode: CameraMode) => void;
  lighting: LightingPreset;
  onSelectLighting: (preset: LightingPreset) => void;
  anatomyLayer: AnatomyLayerId;
  onSelectAnatomyLayer: (layerId: AnatomyLayerId) => void;
  onResetOrbit: () => void;
  onActionHold: (action: AnatomyActionKey, active: boolean) => void;
  activeActionLabel: string;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

const SPEED_OPTIONS = [
  { label: '0.5×', value: 0.5 },
  { label: '1.0×', value: 1.0 },
  { label: '1.8×', value: 1.8 },
  { label: '2.8×', value: 2.8 },
];

const CAMERA_OPTIONS: { label: string; value: CameraMode }[] = [
  { label: '360° 회전', value: 'orbit360' },
  { label: '전면', value: 'anterior' },
  { label: '측면', value: 'lateral' },
  { label: '후면', value: 'posterior' },
  { label: '상체·두부', value: 'upper' },
  { label: '자유 시점', value: 'free' },
];

const LIGHTING_OPTIONS: { label: string; value: LightingPreset }[] = [
  { label: '표준', value: 'clinical' },
  { label: '무영등', value: 'surgical' },
  { label: '콘트라스트', value: 'contrast' },
];

const KINESIOLOGY_CONTROLS: { keyHint: string; label: string; action: AnatomyActionKey }[] = [
  { keyHint: 'W', label: '걷기', action: 'forward' },
  { keyHint: 'S', label: '후진', action: 'backward' },
  { keyHint: 'A', label: '좌회전', action: 'turnLeft' },
  { keyHint: 'D', label: '우회전', action: 'turnRight' },
  { keyHint: 'Space', label: '도약', action: 'jump' },
  { keyHint: 'X', label: '스쿼트', action: 'crouch' },
  { keyHint: 'Q', label: '왼팔 들기', action: 'raiseLeftArm' },
  { keyHint: 'E', label: '오른팔 들기', action: 'raiseRightArm' },
  { keyHint: 'Z', label: '왼팔 뻗기', action: 'reachLeftArm' },
  { keyHint: 'C', label: '오른팔 뻗기', action: 'reachRightArm' },
  { keyHint: '1', label: '왼다리 굴곡', action: 'flexLeftLeg' },
  { keyHint: '2', label: '오른다리 굴곡', action: 'flexRightLeg' },
];

export default function ControlDock({
  isPlaying,
  onTogglePlay,
  speed,
  onSelectSpeed,
  cameraMode,
  onSelectCameraMode,
  lighting,
  onSelectLighting,
  anatomyLayer,
  onSelectAnatomyLayer,
  onResetOrbit,
  onActionHold,
  activeActionLabel,
  isCollapsed,
  onToggleCollapse,
}: ControlDockProps) {
  return (
    <div
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none max-w-[98vw]"
      data-testid="control-dock-wrapper"
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!isCollapsed}
        aria-label={isCollapsed ? '제어 패널 열기' : '제어 패널 숨기기'}
        className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t-md rounded-b bg-[#0f151d]/95 border border-slate-700/80 text-[11px] font-medium text-slate-200 hover:text-white hover:border-sky-400/60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        {isCollapsed ? (
          <>
            <ChevronUp className="w-3 h-3 text-sky-400" aria-hidden="true" />
            <span>패널 열기</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3 h-3 text-sky-400" aria-hidden="true" />
            <span>패널 숨기기</span>
          </>
        )}
      </button>

      <div
        className={`pointer-events-auto transition-all duration-200 ease-out origin-bottom ${
          isCollapsed
            ? 'translate-y-8 opacity-0 pointer-events-none h-0 overflow-hidden'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="flex flex-col items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#0f151d]/95 border border-slate-700/80 shadow-2xl">
          {/* Row 1: Turntable, Speed, Clinical Camera Views, Lighting, Anatomy Layers */}
          <div className="flex flex-wrap xl:flex-nowrap items-center justify-center gap-x-2 gap-y-1">
            <div className="flex items-center gap-1 pr-2 border-r border-slate-700/70">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? '회전 일시정지' : '360° 회전 재생'}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>정지</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>회전</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onResetOrbit}
                aria-label="자세 및 시점 초기화"
                title="자세 및 시점 초기화"
                className="inline-flex items-center justify-center p-1.5 rounded-md bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700/80 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div
              role="group"
              aria-label="회전 속도"
              className="flex items-center gap-0.5 pr-2 border-r border-slate-700/70"
            >
              <span className="text-[11px] font-medium text-slate-400 mr-1 whitespace-nowrap shrink-0">
                속도
              </span>
              {SPEED_OPTIONS.map((opt) => {
                const active = Math.abs(speed - opt.value) < 0.05;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onSelectSpeed(opt.value)}
                    aria-pressed={active}
                    className={`px-1.5 py-1 rounded text-xs font-mono-tabular transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? 'bg-sky-400 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="해부학적 시점"
              className="flex items-center gap-0.5 pr-2 border-r border-slate-700/70"
            >
              <Camera className="w-3.5 h-3.5 text-slate-400 mr-1 shrink-0" aria-hidden="true" />
              {CAMERA_OPTIONS.map((opt) => {
                const active = cameraMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSelectCameraMode(opt.value)}
                    aria-pressed={active}
                    className={`px-1.5 sm:px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? 'bg-slate-100 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="임상 조명"
              className="flex items-center gap-0.5 pr-2 border-r border-slate-700/70"
            >
              <Sun className="w-3.5 h-3.5 text-slate-400 mr-1 shrink-0" aria-hidden="true" />
              {LIGHTING_OPTIONS.map((opt) => {
                const active = lighting === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onSelectLighting(opt.value)}
                    aria-pressed={active}
                    className={`px-1.5 sm:px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? 'bg-slate-700 text-white border border-slate-500 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="해부학 레이어"
              className="flex items-center gap-0.5"
            >
              <Layers className="w-3.5 h-3.5 text-sky-300 mr-1 shrink-0" aria-hidden="true" />
              {ANATOMY_LAYER_LIST.map((layer) => {
                const active = anatomyLayer === layer.id;
                const activeClass =
                  layer.id === 'muscular'
                    ? 'bg-rose-500/25 text-rose-100 border border-rose-400/50 font-semibold'
                    : layer.id === 'skeletal'
                      ? 'bg-slate-200/20 text-white border border-slate-300/60 font-semibold'
                      : 'bg-sky-500/25 text-sky-100 border border-sky-400/50 font-semibold';
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => onSelectAnatomyLayer(layer.id)}
                    aria-pressed={active}
                    className={`px-1.5 sm:px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      active
                        ? activeClass
                        : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
                    }`}
                  >
                    {layer.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Orthopedic / Kinesiology Articulation Controls */}
          <div
            role="group"
            aria-label="인체 관절 및 보행 제어"
            className="w-full pt-1 border-t border-slate-800 flex flex-wrap xl:flex-nowrap items-center justify-center gap-1"
          >
            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-medium text-sky-300 mr-0.5 whitespace-nowrap shrink-0">
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeActionLabel}</span>
            </span>

            {KINESIOLOGY_CONTROLS.map((ctrl) => (
              <button
                key={ctrl.action}
                type="button"
                onPointerDown={() => onActionHold(ctrl.action, true)}
                onPointerUp={() => onActionHold(ctrl.action, false)}
                onPointerLeave={() => onActionHold(ctrl.action, false)}
                onPointerCancel={() => onActionHold(ctrl.action, false)}
                aria-label={`${ctrl.label} (${ctrl.keyHint})`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800/70 border border-slate-700/80 text-[10px] sm:text-[11px] text-slate-200 hover:bg-sky-500/20 hover:border-sky-400/50 active:bg-sky-500/35 transition-colors whitespace-nowrap shrink-0 select-none"
              >
                <kbd className="px-1 py-px rounded bg-slate-950 border border-slate-700 font-mono-tabular text-[9px] sm:text-[10px] text-sky-300">
                  {ctrl.keyHint}
                </kbd>
                <span>{ctrl.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
