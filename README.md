Kimchi Premium Frontend

개요
- React + Vite + Tailwind UI.
- 백엔드 `/dataset` 응답을 시각화하여 김치프리미엄과 가격을 표시합니다.

UI 데이터 흐름
- 시작 시 심볼(BTC 기본)로 `/dataset?start=2020-01-01&end=TODAY&symbol=...` 호출
- 응답의 마지막 행을 상단 카드 요약에 사용
  - Kimchi Premium (Daily): 마지막 행의 `kimchi_pct`
  - USD/KRW: 마지막 행의 `usdkrw` (주말·공휴일은 전일값 ffill)
- 차트는 상단(가격), 하단(김치프리미엄) 2단 레이아웃

타임프레임 동작
- 버튼(1M, 3M, 6M, YTD, 1Y, All) 중 선택 유지
- 심볼 변경 후에도 선택된 타임프레임을 그대로 적용

KST 컷오프 안내
- 안내 배너: “일일 데이터는 매일 오전 9시 30분에 반영됩니다. 공휴일에는 환율 변동이 없으므로 공휴일 전날의 환율 데이터가 사용됩니다.”
- 09:30 이전에는 오늘 데이터가 없을 수 있으며, 이 경우 어제까지의 데이터가 표시됩니다.

로딩/UX
- **백엔드 연결 상태 관리**: 백엔드 연결 실패 시 트렌디한 로딩 카드 표시
- **스마트한 로딩 시스템**: 연결 상태와 데이터 로딩을 분리하여 중복 로딩 방지
- **데이터 로딩 중 중앙 오버레이 팝업 표시**(스피너 + 프로그레스 애니메이션)
- **완료 시 자동으로 닫힘**
- **Greed Index 카드**: 값 옆에 지수대별 이모지 표시
- **DOGE/SOL 선택 시**: "2021년부터 데이터 제공" 안내 배너 표시
- **연결 상태 표시**: 헤더에 연결 상태에 따른 색상 변경 (초록색/주황색)

드래그 선택 구간 요약 카드
- 차트 본문(또는 x축)을 드래그해 기간을 선택하면, 선택된 xRange를 기준으로 상단에 요약 카드가 나타납니다.
- 표시 항목:
  - 평균 Greed: 선택 구간의 평균(FNG ffill 반영)
  - 평균 김치프리미엄: 선택 구간의 평균(%)
  - BTC 상승률: 선택 구간의 첫/마지막 가격으로 계산된 누적 수익률
- 디자인: 안내 배너 바로 아래에 트렌디한 카드가 표시되며, 평균 Greed 값에 따라 카드 배경/글로우 색상이 동적으로 변합니다.
- 초기화(더블클릭/AutoRange) 시 카드 내용은 전체 범위 기준으로 갱신되며, 심볼 변경 시 자동 초기화됩니다.

개발 서버 실행
1) 의존성 설치
   npm install
2) 실행
   npm run dev
3) 접속
   http://localhost:5173

백엔드 연동
- 기본 백엔드 주소: http://localhost:8000
- 필요시 `src/App.jsx`의 `API_BASE`를 환경에 맞게 수정

테스트 팁
- 프론트 진입 전 백엔드에서 심볼별 `POST /backfill/2020/{symbol}`을 1회 수행하면 첫 로딩이 빠릅니다.
- 최신부 N행 삭제 테스트 후 새로고침 시 자동으로 최신부만 보충됩니다.

## 🎯 UI 인터랙션 및 시각적 요소

### 📊 **메인 대시보드 카드**
- **Kimchi Premium 카드**: 현재 김치프리미엄 퍼센트와 USD/KRW 환율 실시간 표시
- **BTC Dominance 카드**: 비트코인 시장 지배력 퍼센트와 컬러 그라디언트 바 (빨강→주황→파랑→진파랑)
- **Greed Index 카드**: 공포/탐욕 지수와 감정 표현 이모지 (😱😨🧊 → 😟😕 → 😐😶 → 😏💰 → 🤩🚀🤑)

### 🎨 **시각적 디자인 요소**
- **다크 테마**: 네이티브 다크 모드 (neutral-950 배경)
- **그라디언트 효과**: 로딩 카드, 버튼, 배경에 블루→퍼플→핑크 그라디언트
- **글로우 효과**: 선택 구간 카드에 동적 글로우 효과 (Greed Index 색상 기반)
- **애니메이션**: 스피너, 펄스, 로딩 바, 호버 효과
- **반응형 레이아웃**: 모바일/태블릿/데스크톱 대응

### 🖱️ **인터랙티브 기능**
- **심볼 선택**: 드롭다운으로 BTC, ETH, SOL, DOGE, XRP, ADA 전환
- **타임프레임 버튼**: 1M, 3M, 6M, YTD, 1Y, All 선택
- **차트 드래그**: x축 영역에서 좌우 드래그로 기간 이동
- **더블클릭**: 차트 더블클릭으로 전체 범위 초기화
- **호버 효과**: 차트 위에서 마우스 호버 시 수직선과 툴팁 표시

### 📈 **차트 시각화**
- **2단 레이아웃**: 상단(가격), 하단(김치프리미엄) 분리
- **Greed Index 배경**: 차트 배경에 공포/탐욕 지수 색상 구간 표시
- **스플라인 곡선**: 부드러운 곡선으로 가격과 김치프리미엄 표시
- **마커 표시**: 단기 타임프레임(1M, 3M, 6M)에서 데이터 포인트 마커 표시
- **드래그 밴드**: 상단/하단에 "Drag Area" 표시로 직관적 조작

### 🎯 **선택 구간 요약 카드**
- **동적 스타일**: 평균 Greed Index에 따른 배경색/테두리/글로우 자동 변경
- **3개 지표**: 평균 Greed, 평균 김치프리미엄, 해당 기간 상승률
- **기간 표시**: 선택된 구간의 시작일~종료일 표시
- **트렌디 디자인**: 둥근 모서리, 그라디언트, 그림자 효과

### 🔄 **로딩 상태 관리**
- **백엔드 연결 카드**: 연결 실패 시 전체 화면 그라디언트 로딩 카드
- **데이터 로딩 오버레이**: 데이터 로딩 중 중앙 팝업 (스피너 + 프로그레스 바)
- **연결 상태 표시**: 헤더에 연결 상태 점 (초록색/주황색)과 애니메이션
- **스마트 로딩**: 연결 상태와 데이터 로딩을 분리하여 중복 방지

## 💡 **Daily Crypto Trader를 위한 인사이트**

### 📊 **김치프리미엄 분석**
- **차익거래 기회**: 김치프리미엄이 높을 때 (5% 이상) 한국 거래소에서 매도, 해외 거래소에서 매수
- **시장 심리 지표**: 김치프리미엄 급등은 한국 투자자들의 FOMO 신호
- **역사적 패턴**: 2021년 암호화폐 버블 시기 김치프리미엄 최고점 기록
- **환율 영향**: USD/KRW 환율 변동이 김치프리미엄에 직접적 영향

### 🎯 **Greed Index 활용**
- **매도 신호**: Greed Index 75 이상 (Extreme Greed) 시 과열 구간
- **매수 신호**: Greed Index 25 이하 (Extreme Fear) 시 공포 구간
- **중립 구간**: 50 근처에서는 시장 관망 또는 소량 매매
- **역사적 상관관계**: Greed Index와 김치프리미엄의 상관관계 분석

### 📈 **BTC Dominance 모니터링**
- **알트코인 사이클**: BTC Dominance 하락 시 알트코인 시즌 시작
- **시장 리더십**: BTC Dominance 상승 시 비트코인 중심 시장
- **포트폴리오 조정**: Dominance 변화에 따른 비트코인/알트코인 비중 조정

### ⏰ **타임프레임별 전략**
- **1M/3M**: 단기 스윙 트레이딩, 김치프리미엄 급변 구간 포착
- **6M/YTD**: 중기 트렌드 분석, 계절성 패턴 파악
- **1Y/All**: 장기 투자 전략, 사이클 분석

### 🔍 **선택 구간 분석**
- **드래그 선택**: 특정 기간의 평균 Greed, 평균 김치프리미엄, 상승률 분석
- **패턴 인식**: 과거 유사한 시장 상황과 현재 비교
- **리스크 관리**: 선택 구간의 변동성과 수익률 분석

### 📱 **실시간 모니터링**
- **일일 업데이트**: 매일 오전 9시 30분 데이터 반영
- **공휴일 대응**: 공휴일에는 전날 환율 데이터 사용
- **연결 상태**: 백엔드 연결 상태 실시간 모니터링

## 🔄 최근 업데이트 (2025-10-12)

### 백엔드 연결 상태 관리
- **트렌디한 로딩 카드**: 백엔드 연결 실패 시 그라디언트 배경의 아름다운 로딩 카드 표시
- **스마트한 Health Check**: 연결된 상태에서는 불필요한 health check 중단
- **연결 끊김 감지**: 데이터 요청 실패 시 자동으로 연결 상태 재확인
- **상태 기반 UI**: 연결 상태에 따른 헤더 색상 변경 및 메인 컨텐츠 비활성화

### 데이터 요청 최적화
- **무한 반복 방지**: 데이터가 한 번 로드되면 재요청하지 않음
- **심볼 변경 시에만 재요청**: 새로운 심볼 선택 시에만 데이터 새로고침
- **로딩 카드 분리**: 백엔드 연결 확인과 데이터 로딩을 분리하여 중복 방지
- **에러 처리 개선**: 네트워크 오류 시 적절한 에러 메시지 표시

### 사용자 경험 개선
- **로딩 상태 통합 관리**: 여러 로딩 상태를 하나로 통합하여 혼란 방지
- **반응형 디자인**: 모바일/데스크톱 대응
- **애니메이션 효과**: 부드러운 전환 효과와 그라디언트 애니메이션
- **성능 최적화**: 불필요한 API 호출 제거로 백엔드 부하 감소

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
