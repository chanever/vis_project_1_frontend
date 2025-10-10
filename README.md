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
- 데이터 로딩 중 중앙 오버레이 팝업 표시(스피너 + 프로그레스 애니메이션)
- 완료 시 자동으로 닫힘
- Greed Index 카드: 값 옆에 지수대별 이모지 표시
- DOGE/SOL 선택 시: “2021년부터 데이터 제공” 안내 배너 표시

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

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
