import { useEffect, useMemo, useState, useRef } from "react";
import createPlotlyComponent from "react-plotly.js/factory";
import Plotly from "plotly.js-dist-min";

const Plot = createPlotlyComponent(Plotly);

const API_BASE = "http://localhost:8000";
const SYMBOLS = ["BTC", "ETH", "SOL", "DOGE", "XRP", "ADA"];
const START_2020 = "2020-01-01";

// 백엔드 연결 상태 확인 함수
async function checkBackendConnection() {
	try {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), 3000); // 3초 타임아웃
		
		const response = await fetch(`${API_BASE}/health`, {
			method: 'GET',
			signal: controller.signal,
			cache: 'no-cache'
		});
		
		clearTimeout(timeoutId);
		return response.ok;
	} catch (error) {
		return false;
	}
}

async function fetchMerged(symbol) {
	// 백엔드의 범용 `/dataset` 엔드포인트 사용: 2020-01-01부터 현재까지
	const end = new Date().toISOString().slice(0, 10);
	const q = new URLSearchParams({ start: START_2020, end, symbol });
	const r = await fetch(`${API_BASE}/dataset?${q.toString()}`);
	if (!r.ok) throw new Error(await r.text());
	const rows = await r.json();
	// 프론트가 기대하는 스키마(timestamp, binance_usdt, kimchi_pct, usdkrw, greed, usd_ffill, greed_ffill)
	return rows.map((row) => ({
		timestamp: row.date,
		binance_usdt: row.usdt_close,
		kimchi_pct: row.kimchi_pct,
		usdkrw: row.usdkrw,
		greed: row.greed ?? null,
		usd_ffill: Boolean(row.usd_ffill),
		greed_ffill: Boolean(row.greed_ffill),
	}));
}

function useDatasetAll(symbol, isConnected, onConnectionLost) {
	const [data, setData] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	const [hasLoaded, setHasLoaded] = useState(false);
	
	useEffect(() => {
		if (!symbol || !isConnected) {
			setData([]);
			setError(null);
			setHasLoaded(false);
			return;
		}
		
		// 이미 로드된 데이터가 있고 심볼이 같으면 재요청하지 않음
		if (hasLoaded && data.length > 0) {
			return;
		}
		
		setLoading(true);
		setError(null);
		fetchMerged(symbol)
			.then((json) => {
				setData(Array.isArray(json) ? json : []);
				setHasLoaded(true);
			})
			.catch((e) => {
				const errorMsg = String(e);
				setError(errorMsg);
				setHasLoaded(false);
				// 네트워크 오류 시 연결 상태 재확인 트리거
				if (errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError')) {
					onConnectionLost && onConnectionLost();
				}
			})
			.finally(() => setLoading(false));
	}, [symbol, isConnected]);
	
	// 심볼이 변경되면 hasLoaded 리셋
	useEffect(() => {
		setHasLoaded(false);
	}, [symbol]);
	
	return { data, loading, error };
}

function greedColor(v) {
	if (v == null) return "#475569";
	const n = Number(v);
	if (n <= 25) return "#1d4ed8";
	if (n <= 50) return "#60a5fa";
	if (n <= 75) return "#fb923c";
	return "#ef4444";
}

function greedEmoji(v) {
    if (v == null || !Number.isFinite(Number(v))) return "";
    const n = Number(v);
    if (n <= 24) return "😱 😨 🧊";      // Extreme Fear
    if (n <= 44) return "😟 😕";          // Fear
    if (n <= 54) return "😐 😶";          // Neutral
    if (n <= 74) return "😏 💰";          // Greed
    return "🤩 🚀 🤑";                     // Extreme Greed
}

function btcDominanceEmoji(v) {
    if (v == null || !Number.isFinite(Number(v))) return "";
    const n = Number(v);
    if (n <= 25) return "🔥 🚀 💥";        // Low dominance - Altcoin season
    if (n <= 50) return "🔥 ⚡ 💫";        // Medium-low - Altcoin momentum
    if (n <= 75) return "₿ ⭐ 🌟";         // Medium-high - Bitcoin gaining
    return "₿ 👑 🏆";                      // High dominance - Bitcoin dominance
}

function btcDominanceMessage(v) {
    if (v == null || !Number.isFinite(Number(v))) return "";
    const n = Number(v);
    if (n <= 25) return "ALT BULLISH?!";   // Extreme altcoin season
    if (n <= 50) return "ALT is coming?!"; // Altcoin season approaching
    return "";                             // No message for high dominance
}

function formatSignedPct(v, digits = 1) {
    if (!Number.isFinite(v)) return "-";
    const sign = v > 0 ? "+" : "";
    return `${sign}${v.toFixed(digits)}%`;
}

function hexToRgba(hex, alpha = 1) {
    if (!hex || typeof hex !== "string") return `rgba(0,0,0,${alpha})`;
    const h = hex.replace("#", "");
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${isFinite(r)?r:0}, ${isFinite(g)?g:0}, ${isFinite(b)?b:0}, ${alpha})`;
}

function LoadingOverlay({ text = "최신 데이터를 불러오는 중..." }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="w-[90%] max-w-sm rounded-2xl border border-neutral-700 bg-neutral-900/85 p-6 shadow-2xl text-center">
                <div className="mx-auto mb-4 h-12 w-12 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
                <p className="text-sm text-neutral-300">{text}</p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                    <div className="h-full w-1/3 animate-[loading_1.2s_ease-in-out_infinite] rounded-full bg-emerald-500/80" />
                </div>
                <style>{`@keyframes loading {0%{transform:translateX(-100%)}50%{transform:translateX(50%)}100%{transform:translateX(200%)}}`}</style>
            </div>
        </div>
    );
}

// 백엔드 연결 로딩 카드 컴포넌트
function BackendConnectionCard({ isConnected, isChecking }) {
    if (isConnected || isChecking) return null;
    
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
            <div className="relative w-[90%] max-w-md rounded-3xl border border-gradient-to-r from-blue-500/20 to-purple-500/20 bg-gradient-to-br from-neutral-900/95 to-neutral-800/95 p-8 shadow-2xl text-center overflow-hidden">
                {/* 배경 그라디언트 애니메이션 */}
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 animate-pulse" />
                
                {/* 메인 컨텐츠 */}
                <div className="relative z-10">
                    {/* 아이콘 */}
                    <div className="mx-auto mb-6 h-16 w-16 rounded-full bg-gradient-to-r from-blue-500/20 to-purple-500/20 flex items-center justify-center">
                        <div className="h-8 w-8 rounded-full border-2 border-blue-400/30 border-t-blue-400 animate-spin" />
                    </div>
                    
                    {/* 제목 */}
                    <h3 className="text-xl font-bold text-white mb-2 bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                        백엔드 연결 중
                    </h3>
                    
                    {/* 설명 */}
                    <p className="text-sm text-neutral-300 mb-6 leading-relaxed">
                        서버와 연결을 시도하고 있습니다.<br />
                        잠시만 기다려주세요...
                    </p>
                    
                    {/* 로딩 바 */}
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-neutral-700/50">
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 animate-[loading-bar_2s_ease-in-out_infinite]" />
                    </div>
                    
                    {/* 상태 표시 */}
                    <div className="mt-4 flex items-center justify-center gap-2 text-xs text-neutral-400">
                        <div className="h-2 w-2 rounded-full bg-orange-400 animate-pulse" />
                        <span>{isChecking ? "연결 확인 중..." : "연결 실패 - 재시도 중..."}</span>
                    </div>
                </div>
                
                {/* CSS 애니메이션 */}
                <style>{`
                    @keyframes loading-bar {
                        0% { transform: translateX(-100%); }
                        50% { transform: translateX(0%); }
                        100% { transform: translateX(100%); }
                    }
                `}</style>
            </div>
        </div>
    );
}

// 백엔드 연결 상태 관리 훅
function useBackendConnection() {
	const [isConnected, setIsConnected] = useState(false);
	const [isChecking, setIsChecking] = useState(true);
	
	useEffect(() => {
		let intervalId = null;
		
		const checkConnection = async () => {
			setIsChecking(true);
			const connected = await checkBackendConnection();
			
			if (connected) {
				// 연결 성공: health check 중단
				setIsConnected(true);
				setIsChecking(false);
				if (intervalId) {
					clearInterval(intervalId);
					intervalId = null;
				}
			} else {
				// 연결 실패: 계속 확인
				setIsConnected(false);
				setIsChecking(false);
			}
		};
		
		// 초기 연결 확인
		checkConnection();
		
		// 연결되지 않은 상태에서만 3초마다 확인
		if (!isConnected) {
			intervalId = setInterval(checkConnection, 3000);
		}
		
		return () => {
			if (intervalId) clearInterval(intervalId);
		};
	}, []);
	
	return { isConnected, isChecking };
}

function useBtcDominance(isConnected) {
	const [dom, setDom] = useState(null);
	const [ts, setTs] = useState(null);
	useEffect(() => {
		if (!isConnected) {
			setDom(null);
			setTs(null);
			return;
		}
		
		let timer = null;
		const pull = () => {
			fetch(`${API_BASE}/btc_dominance`).then((r) => r.json()).then((j) => {
				if (j && typeof j.btc_dominance === "number") {
					setDom(j.btc_dominance);
					setTs(j.last_updated || null);
				}
			}).catch(() => {});
		};
		pull();
		timer = setInterval(pull, 60 * 60 * 1000); // 1시간마다 새로고침
		return () => { if (timer) clearInterval(timer); };
	}, [isConnected]);
	return { dom, ts };
}

export default function App() {
	const [symbol, setSymbol] = useState("BTC");
	const { isConnected, isChecking } = useBackendConnection();
	
	// 연결 끊김 시 재확인 트리거
	const handleConnectionLost = () => {
		// 연결 상태를 false로 강제 설정하여 재확인 트리거
		// 페이지 새로고침 대신 상태만 리셋
		console.log('Connection lost, will retry...');
	};
	
	const { data, loading, error } = useDatasetAll(symbol, isConnected, handleConnectionLost);
	const [hoverX, setHoverX] = useState(null);
	const [xRange, setXRange] = useState(null);
	const [yRange, setYRange] = useState(null);
	const [y2Range, setY2Range] = useState(null);
	const [chartKey, setChartKey] = useState(0);
	const { dom, ts } = useBtcDominance(isConnected);
	const [tf, setTf] = useState("All");
	const plotDivId = useMemo(() => `chart-main-${symbol}`, [symbol]);
	const wrapperRef = useRef(null);
	const bandStateRef = useRef({ dragging: false, startX: 0, startRange: null });
	const [bandDragging, setBandDragging] = useState(false);
const bandTopHeight = 24; // px (상단 밴드 더 두껍게)
const bandBottomHeight = 24; // px (하단 밴드도 두껍게)
	const bandOffset = 56; // px, 상단 밴드를 x축 바로 밑으로 더 올림 (겹침 방지)
	const [hint, setHint] = useState({ visible: false, x: 0, y: 0, text: "" });
	const [showSelCard, setShowSelCard] = useState(true);

// 실시간 폴링 제거: 일일 데이터셋 마지막 값 사용

	const series = useMemo(() => {
		const date = data.map((d) => d.timestamp);
		const usdt = data.map((d) => d.binance_usdt ?? d.binance_btcusdt);
		const kimchi = data.map((d) => d.kimchi_pct);
		const greed = data.map((d) => d.greed);
		return { date, usdt, kimchi, greed };
	}, [data]);

	// 데이터 범위
	const dataMin = useMemo(() => (series.date.length ? series.date[0] : null), [series.date]);
	const dataMax = useMemo(() => (series.date.length ? series.date[series.date.length - 1] : null), [series.date]);

	const initialXRange = useMemo(() => {
		if (!dataMin || !dataMax) return null;
		return [dataMin, dataMax];
	}, [dataMin, dataMax]);
	const initialYRange = useMemo(() => {
		const vals = series.usdt.filter((v) => Number.isFinite(v));
		if (!vals.length) return null;
		const min = Math.min(...vals);
		const max = Math.max(...vals);
		const span = Math.max(max - min, 1);
		const pad = span * 0.06;
		return [min - pad, max + pad];
	}, [series.usdt]);

	const initialY2Range = useMemo(() => {
		const vals = series.kimchi.filter((v) => Number.isFinite(v));
		if (!vals.length) return null;
		const min = Math.min(...vals);
		const max = Math.max(...vals);
		const span = Math.max(max - min, 1);
		const pad = span * 0.06;
		return [min - pad, max + pad];
	}, [series.kimchi]);

	useEffect(() => {
		// 심볼 변경 시 초기화
		setXRange(null); setYRange(null); setHoverX(null); setChartKey((k) => k + 1);
		setShowSelCard(true);
	}, [symbol]);

	useEffect(() => {
		if (initialXRange && !xRange) setXRange(initialXRange);
		if (initialYRange && !yRange) setYRange(initialYRange);
		if (initialY2Range && !y2Range) setY2Range(initialY2Range);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [initialXRange, initialYRange, initialY2Range]);

	// 선택된 timeframe(tf)에 맞춰 보이는 구간을 일관되게 설정
	useEffect(() => {
		if (!data.length) return;
		const end = new Date(data[data.length - 1].timestamp);
		let start = null;
		if (tf === "All") {
			setXRange([data[0].timestamp, data[data.length - 1].timestamp]);
			return;
		}
		if (tf === "YTD") {
			const y = new Date(end); y.setMonth(0, 1); y.setHours(0, 0, 0, 0);
			start = y;
		} else if (tf.endsWith("M")) {
			const m = parseInt(tf.replace("M", ""), 10);
			const s = new Date(end); s.setMonth(s.getMonth() - m);
			start = s;
		} else if (tf.endsWith("Y")) {
			const y = parseInt(tf.replace("Y", ""), 10);
			const s = new Date(end); s.setFullYear(s.getFullYear() - y);
			start = s;
		}
		if (start) setXRange([start.toISOString(), end.toISOString()]);
	}, [data, tf]);

	// 보이는 x 구간에 맞춰 y 범위를 자동 조정(여백 최소화)
	useEffect(() => {
		if (!xRange || !series.date.length) return;
		const from = new Date(xRange[0]).getTime();
		const to = new Date(xRange[1]).getTime();
		let minY = Number.POSITIVE_INFINITY;
		let maxY = Number.NEGATIVE_INFINITY;
		for (let i = 0; i < series.date.length; i++) {
			const t = new Date(series.date[i]).getTime();
			if (t >= from && t <= to) {
				const v = series.usdt[i];
				if (Number.isFinite(v)) {
					if (v < minY) minY = v;
					if (v > maxY) maxY = v;
				}
			}
		}
		if (Number.isFinite(minY) && Number.isFinite(maxY)) {
			const span = Math.max(1, maxY - minY);
			const pad = span * 0.06;
			setYRange([minY - pad, maxY + pad]);
		}
	}, [xRange, series]);

	// 보이는 x 구간에 맞춰 하단 y2 범위를 자동 조정
	useEffect(() => {
		if (!xRange || !series.date.length) return;
		const from = new Date(xRange[0]).getTime();
		const to = new Date(xRange[1]).getTime();
		let minY = Number.POSITIVE_INFINITY;
		let maxY = Number.NEGATIVE_INFINITY;
		for (let i = 0; i < series.date.length; i++) {
			const t = new Date(series.date[i]).getTime();
			if (t >= from && t <= to) {
				const v = series.kimchi[i];
				if (Number.isFinite(v)) {
					if (v < minY) minY = v;
					if (v > maxY) maxY = v;
				}
			}
		}
		if (Number.isFinite(minY) && Number.isFinite(maxY)) {
			const span = Math.max(1, maxY - minY);
			const pad = span * 0.06;
			setY2Range([minY - pad, maxY + pad]);
		}
	}, [xRange, series]);

	// 차트 본문 드래그 비활성화: Plotly draglayer 중 본문(nsewdrag/nsdrag) 비활성화, x축(ewdrag)은 유지
	useEffect(() => {
		const applyGuards = () => {
			const host = document.getElementById(plotDivId);
			if (!host) return;
			const draglayer = host.querySelector('.draglayer');
			if (!draglayer) return;
			draglayer.querySelectorAll('.nsewdrag, .nsdrag').forEach((el) => { el.style.pointerEvents = 'none'; el.style.cursor = 'default'; });
			draglayer.querySelectorAll('.ewdrag').forEach((el) => { el.style.pointerEvents = 'all'; el.style.cursor = 'ew-resize'; });
			// 기본적으로 본문에서 드래그 금지, x축 위에서만 드래그 허용
			try {
				// disable on plot area
				Plotly.relayout(host, { dragmode: false });
				const enable = () => { try { Plotly.relayout(host, { dragmode: 'pan' }); } catch (_) {} };
				const disable = () => { try { Plotly.relayout(host, { dragmode: false }); } catch (_) {} };
				const xLayers = host.querySelectorAll('.xaxislayer-above, .xaxislayer-below');
				xLayers.forEach((el) => {
					el.addEventListener('mouseenter', enable, { passive: true });
					el.addEventListener('mouseleave', disable, { passive: true });
				});
			} catch (_) {}
		};
		const t = setTimeout(applyGuards, 0);
		return () => clearTimeout(t);
	}, [plotDivId, chartKey, series.date]);

	// 하이라이트 드래그 밴드: x축 하단에서만 좌우 이동
	useEffect(() => {
		const onMove = (e) => {
			if (!bandStateRef.current.dragging) return;
			const host = wrapperRef.current;
			if (!host) return;
			const rect = host.getBoundingClientRect();
			const width = Math.max(1, rect.width);
			const dx = e.clientX - bandStateRef.current.startX;
			const range = bandStateRef.current.startRange || (xRange || initialXRange);
			if (!range) return;
			const r0 = new Date(range[0]).getTime();
			const r1 = new Date(range[1]).getTime();
			const span = Math.max(1, r1 - r0);
			const delta = -dx * (span / width); // 좌로 드래그 → 과거로 이동
			const dmin = dataMin ? new Date(dataMin).getTime() : r0;
			const dmax = dataMax ? new Date(dataMax).getTime() : r1;
			let n0 = r0 + delta;
			let n1 = r1 + delta;
			// 클램프
			if (n0 < dmin) { const diff = dmin - n0; n0 += diff; n1 += diff; }
			if (n1 > dmax) { const diff = n1 - dmax; n0 -= diff; n1 -= diff; }
			setXRange([new Date(n0).toISOString(), new Date(n1).toISOString()]);
		};
		const onUp = () => { if (bandStateRef.current.dragging) { bandStateRef.current.dragging = false; setBandDragging(false); } };
		window.addEventListener("mousemove", onMove);
		window.addEventListener("mouseup", onUp);
		return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
	}, [xRange, initialXRange, dataMin, dataMax]);

	const upperDomain = [0.6, 1.0];
	const lowerDomain = [0, 0.46];

	const layout = useMemo(() => {
		const shapes = [];
		if (series.date.length > 0) {
			// 연속된 greed 색상 구간으로 병합
			const times = series.date.map((d) => new Date(d).getTime());
			const colors = series.greed.map((g) => greedColor(g));
			const n = times.length;
			const makeBoundary = (i) => {
				if (n === 1) return [times[0] - 12 * 60 * 60 * 1000, times[0] + 12 * 60 * 60 * 1000];
				if (i === 0) return [times[0] - (times[1] - times[0]) / 2, (times[0] + times[1]) / 2];
				if (i === n - 1) return [(times[n - 2] + times[n - 1]) / 2, times[n - 1] + (times[n - 1] - times[n - 2]) / 2];
				return [(times[i - 1] + times[i]) / 2, (times[i] + times[i + 1]) / 2];
			};
			let runStart = 0;
			for (let i = 1; i <= n; i++) {
				const colorEq = i < n && colors[i] === colors[runStart];
				if (colorEq) continue;
				// 구간 [runStart, i-1]를 하나의 사각형으로
				const [x0Start] = makeBoundary(runStart);
				const [, x1End] = makeBoundary(Math.min(n - 1, i - 1));
				const color = colors[runStart];
				const x0 = new Date(x0Start).toISOString();
				const x1 = new Date(x1End).toISOString();
				// 상단 가격 축: x/y 도메인에 부착하여 확대/이동과 동기화
				shapes.push({ type: "rect", xref: "x", yref: "y domain", x0, x1, y0: 0, y1: 1, line: { width: 0 }, fillcolor: color, opacity: 0.20, layer: "below" });
				// 하단 김치프리미엄 축: x2/y2 도메인에 부착
				shapes.push({ type: "rect", xref: "x2", yref: "y2 domain", x0, x1, y0: 0, y1: 1, line: { width: 0 }, fillcolor: color, opacity: 0.20, layer: "below" });
				runStart = i;
			}
		}
		if (hoverX != null) shapes.push({ type: "line", xref: "x", yref: "paper", x0: hoverX, x1: hoverX, y0: 0, y1: 1, line: { color: "#cbd5e1", width: 1, dash: "dot" } });

		const hasInitial = Boolean(initialXRange);
		return {
			paper_bgcolor: "#0b0f14",
			plot_bgcolor: "#0b0f14",
			font: { color: "#e5e7eb" },
			grid: { rows: 2, columns: 1, subplots: [["xy"], ["xy2"]], roworder: "top to bottom" },
			height: 600,
			margin: { l: 56, r: 16, t: 36, b: 32 },
			showlegend: false,
			hovermode: "x unified",
			hoverlabel: { bgcolor: "#0f172a", bordercolor: "#0f172a", font: { color: "#e5e7eb" } },
			shapes,
			uirevision: symbol,
			xaxis: {
				type: "date",
				domain: [0, 1],
				anchor: "y",
				title: "일자별 기간",
				titlefont: { color: "#e5e7eb" },
				tickfont: { color: "#94a3b8" },
				gridcolor: "#1f2a37",
				showspikes: true,
				spikecolor: "#94a3b8",
				spikethickness: 1,
				spikedash: "dot",
				spikemode: "across",
				spikedistance: -1,
				autorange: hasInitial ? false : !xRange,
				range: (xRange || initialXRange) || undefined,
				constrain: "range",
				automargin: true,
				rangeselector: { visible: false },
				rangeslider: { visible: false },
			},
            yaxis: { title: `${symbol} 일자별 가격 (USDT)`, titlefont: { color: "#e5e7eb" }, tickfont: { color: "#94a3b8" }, gridcolor: "#1f2a37", showgrid: false, anchor: "x", domain: upperDomain, zeroline: false, autorange: yRange ? false : true, range: yRange || undefined, automargin: true },
			xaxis2: { matches: "x", domain: [0, 1], anchor: "y2", title: "일자별 기간", titlefont: { color: "#e5e7eb" }, tickfont: { color: "#94a3b8" }, gridcolor: "#1f2a37", showspikes: true, spikecolor: "#94a3b8", spikethickness: 1, spikedash: "dot", spikemode: "across", spikedistance: -1, automargin: true },
            yaxis2: { title: `${symbol} 일자별 김치프리미엄 (%)`, titlefont: { color: "#e5e7eb" }, tickfont: { color: "#94a3b8" }, gridcolor: "#1f2a37", showgrid: false, domain: lowerDomain, zeroline: false, automargin: true, autorange: y2Range ? false : true, range: y2Range || undefined },
			dragmode: "pan",
		};
	}, [series, hoverX, xRange, yRange, symbol, initialXRange]);

	const traces = useMemo(() => {
		const priceLine = { x: series.date, y: series.usdt, customdata: series.kimchi, type: "scatter", mode: "lines", line: { color: "#10b981", width: 2, shape: "spline", smoothing: 0.6 }, fill: "tozeroy", fillcolor: "rgba(16,185,129,0.06)", name: `${symbol}USDT (Binance)`, yaxis: "y", xaxis: "x", hovertemplate: "%{x}<br>Price: %{y:.2f}<br><span style='display:inline-block;width:12px;height:2px;background:#f59e0b;margin-right:6px;vertical-align:middle'></span>Kimchi: %{customdata:.2f}%<extra></extra>" };
		const showMarkers = tf === "1M" || tf === "3M" || tf === "6M";
    const priceMarkers = showMarkers ? { x: series.date, y: series.usdt, type: "scatter", mode: "markers", marker: { size: 5, color: "#ef4444" }, name: "", showlegend: false, hoverinfo: "skip", yaxis: "y", xaxis: "x" } : null;
    const kimchiMarkers = showMarkers ? { x: series.date, y: series.kimchi, type: "scatter", mode: "markers", marker: { size: 4, color: "#ef4444" }, name: "", showlegend: false, hoverinfo: "skip", yaxis: "y2", xaxis: "x2" } : null;
		const kimchiLine = { x: series.date, y: series.kimchi, customdata: series.usdt, type: "scatter", mode: "lines", line: { color: "#f59e0b", width: 2, shape: "spline", smoothing: 0.6 }, fill: "tozeroy", fillcolor: "rgba(245,158,11,0.08)", name: "Kimchi %", yaxis: "y2", xaxis: "x2", hovertemplate: "%{x}<br><span style='display:inline-block;width:12px;height:2px;background:#f59e0b;margin-right:6px;vertical-align:middle'></span>Kimchi: %{y:.2f}%<br>Price: %{customdata:.2f}<extra></extra>" };
		const baseline = { x: series.date, y: series.date.map(() => 0), type: "scatter", mode: "lines", line: { color: "#6b7280", width: 1, dash: "dot" }, name: "0% baseline", yaxis: "y2", xaxis: "x2", showlegend: false, hoverinfo: "skip" };
    return [priceLine].concat(priceMarkers ? [priceMarkers] : []).concat([kimchiLine]).concat(kimchiMarkers ? [kimchiMarkers] : []).concat([baseline]);
	}, [series, symbol, tf]);

	const handleRelayout = (ev) => {
		// autorange 신호 → 완전 초기화(현재 심볼 데이터 범위)
		if (ev["xaxis.autorange"] === true || ev["yaxis.autorange"] === true) {
			setHoverX(null); setXRange(initialXRange || null); setYRange(initialYRange || null); setChartKey((k) => k + 1);
			setShowSelCard(true);
			return;
		}
		const xr0 = ev["xaxis.range[0]"]; const xr1 = ev["xaxis.range[1]"];
		if (xr0 && xr1) {
			// 데이터 범위 밖으로 나가면 클램프
			const clamp = (v) => {
				if (!dataMin || !dataMax) return v;
				const dv = new Date(v).getTime();
				const dmin = new Date(dataMin).getTime();
				const dmax = new Date(dataMax).getTime();
				return new Date(Math.min(Math.max(dv, dmin), dmax)).toISOString();
			};
			setXRange([clamp(xr0), clamp(xr1)]);
			setShowSelCard(true);
		}
		const yr0 = ev["yaxis.range[0]"]; const yr1 = ev["yaxis.range[1]"];
		if (yr0 && yr1) setYRange([yr0, yr1]);
	};

	// 선택 구간 요약 통계 (평균 Greed, 평균 김프, BTC 상승률)
	const selectionStats = useMemo(() => {
		if (!xRange || !series.date.length) return null;
		const from = new Date(xRange[0]).getTime();
		const to = new Date(xRange[1]).getTime();
		const inRangeIdx = [];
		for (let i = 0; i < series.date.length; i++) {
			const t = new Date(series.date[i]).getTime();
			if (t >= from && t <= to) inRangeIdx.push(i);
		}
		if (inRangeIdx.length < 2) return null;
		// 평균 Greed
		let greedSum = 0, greedCnt = 0;
		for (const i of inRangeIdx) {
			const g = Number(series.greed[i]);
			if (Number.isFinite(g)) { greedSum += g; greedCnt += 1; }
		}
		const avgGreed = greedCnt ? (greedSum / greedCnt) : NaN;
		// 평균 김프
		let kpSum = 0, kpCnt = 0;
		for (const i of inRangeIdx) {
			const k = Number(series.kimchi[i]);
			if (Number.isFinite(k)) { kpSum += k; kpCnt += 1; }
		}
		const avgKimchi = kpCnt ? (kpSum / kpCnt) : NaN;
		// BTC 상승률
		const firstIdx = inRangeIdx[0];
		const lastIdx = inRangeIdx[inRangeIdx.length - 1];
		const p0 = Number(series.usdt[firstIdx]);
		const p1 = Number(series.usdt[lastIdx]);
		const pct = (Number.isFinite(p0) && Number.isFinite(p1) && p0 !== 0) ? ((p1 / p0 - 1) * 100) : NaN;
		return {
			count: inRangeIdx.length,
			avgGreed,
			avgKimchi,
			pct,
			from: new Date(from).toISOString().slice(0,10),
			to: new Date(to).toISOString().slice(0,10),
		};
	}, [xRange, series]);

	// 선택 구간 요약 카드 스타일(평균 Greed 색상 기반 동적 배경/테두리/글로우)
	const selectionCardStyle = useMemo(() => {
		if (!selectionStats || !Number.isFinite(selectionStats.avgGreed)) return {};
		const base = greedColor(selectionStats.avgGreed); // hex
		const bgA = hexToRgba(base, 0.16);
		const border = hexToRgba(base, 0.28);
		const glow = hexToRgba(base, 0.18);
		return {
			background: bgA,
			borderColor: border,
			boxShadow: `0 0 0 1px ${hexToRgba(base, 0.12)}, 0 10px 28px ${glow}`,
		};
	}, [selectionStats]);

  return (
		<div className="min-h-screen bg-neutral-950 text-neutral-100">
			{/* 백엔드 연결 상태 카드 */}
			<BackendConnectionCard isConnected={isConnected} isChecking={isChecking} />
			
			<header className="sticky top-0 z-20 backdrop-blur supports-[backdrop-filter]:bg-neutral-950/70 bg-neutral-950/80 border-b border-neutral-800">
				<div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
					<div className="flex items-center gap-3">
						<div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-orange-400 animate-pulse'}`} />
						<h1 className="text-lg font-semibold tracking-tight">Kimchi Premium Analytics</h1>
					</div>
					<a className="text-xs text-neutral-400 hover:text-neutral-200" href="#">Docs</a>
				</div>
			</header>

			<main className={`max-w-7xl mx-auto px-4 py-6 space-y-6 ${!isConnected ? 'opacity-50 pointer-events-none' : ''}`}>
				<section className="grid grid-cols-1 md:grid-cols-3 gap-3">
					<div className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-4 h-28">
						<p className="text-xs text-neutral-400">Kimchi Premium (Daily)</p>
						<p className="text-2xl font-semibold mt-1">{data.length ? `${Number(data[data.length - 1].kimchi_pct).toFixed(2)}%` : "-"}</p>
						<p className="text-xs mt-2 text-neutral-400">USD/KRW: {data.length ? Number(data[data.length - 1].usdkrw).toLocaleString() : "-"}</p>
					</div>
						<div className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-4 h-28">
							<p className="text-xs text-neutral-400">BTC Dominance (daily)</p>
							<div className="flex items-start justify-between mt-1">
								<div className="flex items-center gap-2">
									<p className="text-2xl font-semibold">{dom != null ? `${dom.toFixed(2)}%` : "-"}</p>
									{dom != null && btcDominanceMessage(dom) && (
										<span className="text-xs font-bold text-orange-400 bg-orange-400/10 px-1.5 py-0.5 rounded-full border border-orange-400/20">
											{btcDominanceMessage(dom)}
										</span>
									)}
								</div>
								<div className="text-3xl leading-none -mt-3">
									{dom != null ? btcDominanceEmoji(dom) : ""}
								</div>
							</div>
							<div className="mt-4 relative h-2">
								<div className="absolute inset-0 rounded-full" style={{ background: `linear-gradient(90deg,#ef4444,#fb923c,#60a5fa,#1d4ed8)` }} />
								{dom != null && (
									<div className="absolute -top-2 text-[8px] leading-none" style={{ left: `${Math.max(0, Math.min(100, dom))}%`, transform: "translateX(-50%) rotate(180deg)" }}>
										<div className="text-neutral-100">▲</div>
									</div>
								)}
							</div>
						</div>
						<div className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-4 h-28">
						<p className="text-xs text-neutral-400">Greed Index (daily)</p>
						<div className="flex items-start justify-between mt-1">
							<p className="text-2xl font-semibold">{data.length ? (data[data.length - 1].greed ?? "-") : "-"}</p>
							<div className="text-3xl leading-none -mt-3">
								{data.length ? greedEmoji(data[data.length - 1].greed) : ""}
							</div>
						</div>
						<div className="mt-4 relative h-2">
							<div className="absolute inset-0 rounded-full" style={{ background: `linear-gradient(90deg,#1d4ed8,#60a5fa,#fb923c,#ef4444)` }} />
							{data.length && data[data.length - 1].greed != null && (
								<div className="absolute -top-2 text-[8px] leading-none" style={{ left: `${Math.max(0, Math.min(100, Number(data[data.length - 1].greed)))}%`, transform: "translateX(-50%) rotate(180deg)" }}>
									<div className="text-neutral-100">▲</div>
								</div>
							)}
						</div>
					</div>
				</section>

				<div className="flex items-center gap-2">
					<label className="text-xs text-neutral-400">Symbol</label>
					<select className="bg-neutral-900 border border-neutral-800 rounded px-2 py-1 text-sm" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
						{SYMBOLS.map((s) => (<option key={s} value={s}>{s}</option>))}
					</select>
					{loading && <span className="text-xs text-neutral-500">불러오는 중...</span>}
					{error && <span className="text-xs text-red-400">{String(error)}</span>}
				</div>

				<div className="rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-200 px-3 py-2 text-xs flex items-center gap-2">
					<span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
					일일 데이터는 매일 오전 9시 30분에 반영됩니다. 공휴일에는 환율 변동이 없으므로 공휴일 전날의 환율 데이터가 사용됩니다.
				</div>

				{/* 선택 구간 요약 카드: 안내 배너 아래, 트렌디 강조 디자인 */}
				{selectionStats && (
					<div className="mt-3 rounded-2xl px-4 py-3 text-[13px] text-emerald-100" style={selectionCardStyle}>
						<div className="flex items-center justify-between gap-3">
							<div className="flex items-center gap-2 text-emerald-200/90">
								<span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-1 text-[11px]">
									<span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
									{selectionStats.from} ~ {selectionStats.to}
								</span>
							</div>
						</div>
						<div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
							<div className="rounded-lg bg-neutral-900/50 border border-neutral-800 px-3 py-2">
								<p className="text-[11px] text-neutral-400">평균 Greed</p>
								<p className="mt-0.5 text-lg font-semibold text-emerald-200">{Number.isFinite(selectionStats.avgGreed) ? selectionStats.avgGreed.toFixed(0) : '-'}</p>
							</div>
							<div className="rounded-lg bg-neutral-900/50 border border-neutral-800 px-3 py-2">
								<p className="text-[11px] text-neutral-400">평균 김프</p>
								<p className="mt-0.5 text-lg font-semibold text-emerald-200">{Number.isFinite(selectionStats.avgKimchi) ? `${selectionStats.avgKimchi.toFixed(1)}%` : '-'}</p>
							</div>
							<div className="rounded-lg bg-neutral-900/50 border border-neutral-800 px-3 py-2">
								<p className="text-[11px] text-neutral-400">해당 기간 {symbol} 상승률</p>
								<p className="mt-0.5 text-lg font-semibold text-emerald-200">{formatSignedPct(selectionStats.pct, 1)}</p>
							</div>
						</div>
					</div>
				)}

				{/* 상장 연도 안내: DOGE, SOL은 2021년부터 데이터 제공 */}
				{(["DOGE", "SOL"].includes(symbol)) && (
					<div className="rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-200 px-3 py-2 text-xs">
						{symbol}는 2020년에 상장되지 않아, 데이터는 2021년부터 제공됩니다.
					</div>
				)}

				<section className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-3">
				<div className="flex items-center justify-between px-1 pb-2">
					<div className="flex items-center gap-3">
						<h2 className="text-sm font-medium text-neutral-300">{symbol}USDT & Kimchi Premium</h2>
						<div className="text-[10px] text-neutral-400">x: 일자별 기간 · y(상): {symbol} 가격(USDT) · y(하): 김치프리미엄(%)</div>
					</div>
					<div className="flex items-center gap-2">
					{["1M","3M","6M","YTD","1Y","All"].map((k) => (
							<button key={k}
								className={`text-[11px] px-2 py-1 rounded border ${tf===k?"bg-emerald-600/30 border-emerald-500 text-emerald-200":"bg-neutral-800/60 border-neutral-700 text-neutral-300"}`}
							onClick={() => { setTf(k); }}>
								{k}
							</button>
						))}
					</div>
		      </div>
				<div ref={wrapperRef} className="relative">
				<Plot
					key={chartKey}
					data={traces}
					layout={layout}
					style={{ width: "100%" }}
					config={{ displayModeBar: true, responsive: true, scrollZoom: false, displaylogo: false, modeBarButtonsToRemove: ["select2d","lasso2d","toggleSpikelines","zoom2d","autoScale2d"], doubleClick: false }}
					divId={plotDivId}
					onHover={(e) => { if (e?.points && e.points.length > 0) setHoverX(e.points[0].x); }}
					onUnhover={() => { setHoverX(null); }}
					onDoubleClick={() => { setHoverX(null); setXRange(initialXRange || null); setYRange(initialYRange || null); setChartKey((k) => k + 1); }}
					onRelayout={handleRelayout}
				/>
				{/* 상단(상 패널 하단 경계) 드래그 밴드 */}
				<div
					className="absolute left-0 right-0 flex items-center justify-center select-none"
					style={{ top: `calc(${(upperDomain[0] * 100).toFixed(2)}% - ${bandTopHeight + bandOffset}px)`, height: bandTopHeight, cursor: bandDragging ? "grabbing" : "grab", background: bandDragging ? "rgba(16,185,129,0.20)" : "rgba(16,185,129,0.12)" }}
					onMouseEnter={(e) => { setHint({ visible: true, x: e.clientX, y: e.clientY - 28, text: "좌우로 드래그하여 기간을 이동하세요" }); }}
					onMouseMove={(e) => { if (!bandStateRef.current.dragging) setHint((h) => ({ ...h, x: e.clientX, y: e.clientY - 28 })); }}
					onMouseLeave={() => { if (!bandStateRef.current.dragging) setHint({ visible: false, x: 0, y: 0, text: "" }); }}
					onMouseDown={(e) => { setHint({ visible: false, x: 0, y: 0, text: "" }); bandStateRef.current.dragging = true; bandStateRef.current.startX = e.clientX; bandStateRef.current.startRange = (xRange || initialXRange); setBandDragging(true); }}
				>
					<div className="text-[10px] text-emerald-200/90 tracking-wide" style={{ pointerEvents: "none" }}>Drag Area</div>
				</div>
				{/* 하단 드래그 밴드 (하 패널 하단 경계) */}
				<div
					className="absolute left-0 right-0 flex items-center justify-center select-none"
					style={{ bottom: 0, height: bandBottomHeight, cursor: bandDragging ? "grabbing" : "grab", background: bandDragging ? "rgba(16,185,129,0.18)" : "rgba(16,185,129,0.10)" }}
					onMouseEnter={(e) => { setHint({ visible: true, x: e.clientX, y: e.clientY - 28, text: "좌우로 드래그하여 기간을 이동하세요" }); }}
					onMouseMove={(e) => { if (!bandStateRef.current.dragging) setHint((h) => ({ ...h, x: e.clientX, y: e.clientY - 28 })); }}
					onMouseLeave={() => { if (!bandStateRef.current.dragging) setHint({ visible: false, x: 0, y: 0, text: "" }); }}
					onMouseDown={(e) => { setHint({ visible: false, x: 0, y: 0, text: "" }); bandStateRef.current.dragging = true; bandStateRef.current.startX = e.clientX; bandStateRef.current.startRange = (xRange || initialXRange); setBandDragging(true); }}
				>
					<div className="text-[10px] text-emerald-200/90 tracking-wide" style={{ pointerEvents: "none" }}>Drag Area</div>
				</div>
				</div>
				</section>

				{/* 드래그 힌트 툴팁 */}
				{hint.visible && (
					<div className="fixed z-40 pointer-events-none text-[11px] px-2 py-1 rounded bg-neutral-800/90 border border-neutral-700 text-neutral-100 shadow" style={{ left: hint.x + 10, top: hint.y }}>
						{hint.text}
					</div>
				)}

			</main>

			{/* 로딩 팝업: 백엔드 연결 중이거나 데이터 로딩 중에만 표시 */}
			{isChecking && (
				<LoadingOverlay text="백엔드 연결 확인 중..." />
			)}
			{loading && isConnected && !isChecking && (
				<LoadingOverlay text="최신 데이터를 불러오는 중..." />
			)}
      </div>
	);
}
