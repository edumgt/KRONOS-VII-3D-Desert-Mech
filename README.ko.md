# KRONOS-VII — 3D Desert Mech

[English](./README.md) | [한국어](./README.ko.md)

사막 협곡 위에 우뚝 선 **64m** 규모의 거대 메카닉을 감상하고 직접 조종할 수 있는 인터랙티브 **Three.js** 3D 디오라마 프로젝트입니다. 연속 360도 시네마틱 드론 오르빗, 자율 기동 동반 메카닉 스쿼드론, 실시간 모래 입자 시뮬레이션 및 파일럿/관절 액션을 지원합니다.

---

## 주요 화면

### 1. 360° 드론 오르빗 — 에이펙스 (`Apex`) · Sunbreak
![360° 드론 오르빗 - 에이펙스](docs/screenshots/01-drone-orbit-apex.png)

### 2. 조종관 1인칭 뷰 (`Cockpit`) — 캐년 레이더 및 HUD
![조종관 HUD 화면](docs/screenshots/02-cockpit-hud.png)

### 3. 로우 앵글 스케일 뷰 (`Scale`) — 소버린 (`Sovereign`) · Dusk
![스케일 뷰 - 소버린 Dusk](docs/screenshots/03-scale-dusk-sovereign.png)

---

## 주요 기능

- **64m 스케일 프로시저럴 메카닉 & 동반 스쿼드론**
  - 관절 가동 팔·다리, 플라즈마 윙, 스러스터와 `EffectComposer` + `UnrealBloomPass` 기반 실시간 블룸 포스트 프로세싱을 적용했습니다.
  - 주변 사막 협곡을 순찰하는 자율 기동 동반 메카닉 스쿼드론이 함께 렌더링됩니다.
- **3가지 메카닉 스타일 프리셋**
  - **에이펙스 (Apex)** — Tactical Titanium · Cyan Plasma
  - **발키리 (Stealth)** — Obsidian Carbon · Crimson Plasma
  - **소버린 (Sovereign)** — Pearl Ceramic · Imperial Gold
- **6가지 카메라 모드**
  - `360° Drone` (`orbit360`) — `0.5×`, `1.0×`, `1.8×`, `2.8×` 배속 조절이 가능한 360° 원형 드론 오르빗
  - `조종관` (`cockpit`) — `KRONOS-VII // APEX LINK` HUD와 캐년 레이더가 표시되는 1인칭 바이저 브리지 뷰
  - `파일럿` (`pilot3rd`) — 3인칭 파일럿 추적 카메라
  - `Free` (`free`) — `OrbitControls` 기반 자유 드래그 탐색
  - `Scale` (`lowScale`) — 64m 거대 스케일을 강조하는 로우 앵글 뷰
  - `Rear` (`rearSpine`) — 후면 스파인 및 스러스터 뷰
- **3가지 대기 환경 프리셋**
  - `Sunbreak`, `Dusk`, `Storm` 프리셋에 따른 조명, 안개 및 바람 기반 모래 입자 시뮬레이션
- **실시간 메카닉 기동 및 사지 액션**
  - 키보드 또는 하단 접이식 컨트롤 독을 통해 걷기, 회전, 부스터 질주, 점프, 앉기, 팔 들기, 펀치, 발차기 액션을 수행할 수 있습니다.

---

## 조작법

| 키 | 동작 |
| --- | --- |
| `W` / `S` 또는 `↑` / `↓` | 걷기 / 후진 |
| `A` / `D` 또는 `←` / `→` | 좌회전 / 우회전 |
| `Space` | 점프 |
| `Shift` | 부스터 (질주) |
| `X` / `Left Ctrl` | 앉기 |
| `Q` / `E` | 왼팔 / 오른팔 들기 |
| `Z` / `C` | 왼펀치 / 오른펀치 |
| `1` / `2` | 왼발차기 / 오른발차기 |
| `V` | 조종관 뷰 전환 |
| `P` | 360° 드론 오르빗 재생 / 일시정지 |
| `H` | 하단 컨트롤 독 숨기기 / 보이기 (Zen 모드) |

---

## 기술 스택

- **프레임워크**: Next.js 15, React 19, TypeScript
- **3D 및 포스트 프로세싱**: Three.js (`OrbitControls`, `RoomEnvironment`, `EffectComposer`, `UnrealBloomPass`, `OutputPass`)
- **스타일링 & UI**: Tailwind CSS v4, Lucide React, Motion

---

## 시작하기

### 사전 요구사항

- Node.js 20+ (또는 Bun)

### 설치 및 실행

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)으로 접속합니다.

### 기타 스크립트

```bash
npm run build   # 프로덕션 빌드
npm run start   # 프로덕션 서버 실행
npm run lint    # ESLint 검사
```
