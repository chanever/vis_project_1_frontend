import { useEffect, useMemo, useState, useRef } from "react";
import createPlotlyComponent from "react-plotly.js/factory";
import Plotly from "plotly.js-dist-min";

const Plot = createPlotlyComponent(Plotly);

const API_BASE = "http://localhost:8000";
const SYMBOLS = ["BTC", "ETH", "SOL", "DOGE", "XRP", "ADA"];
const START_2024 = "2024-01-01";

async function fetchMerged(symbol) {
	// 백엔드의 범용 `/dataset` 엔드포인트 사용: 2024-01-01부터 최신(2025-09-30)까지
	const end = new Date().toISOString().slice(0, 10);
	const q = new URLSearchParams({ start: START_2024, end, symbol });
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

function useDatasetAll(symbol) {
	const [data, setData] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(null);
	useEffect(() => {
		if (!symbol) return;
		setLoading(true);
		setError(null);
		fetchMerged(symbol)
			.then((json) => setData(Array.isArray(json) ? json : []))
			.catch((e) => setError(String(e)))
			.finally(() => setLoading(false));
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

function useBtcDominance() {
	const [dom, setDom] = useState(null);
	const [ts, setTs] = useState(null);
	useEffect(() => {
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
	}, []);
	return { dom, ts };
}

export default function App() {
	const [symbol, setSymbol] = useState("BTC");
	const { data, loading, error } = useDatasetAll(symbol);
	const [hoverX, setHoverX] = useState(null);
	const [xRange, setXRange] = useState(null);
	const [yRange, setYRange] = useState(null);
	const [chartKey, setChartKey] = useState(0);
	const { dom, ts } = useBtcDominance();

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

	useEffect(() => {
		// 심볼 변경 시 초기화
		setXRange(null); setYRange(null); setHoverX(null); setChartKey((k) => k + 1);
	}, [symbol]);

	useEffect(() => {
		if (initialXRange && !xRange) setXRange(initialXRange);
		if (initialYRange && !yRange) setYRange(initialYRange);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [initialXRange, initialYRange]);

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
				rangeselector: {
					buttons: [
						{ count: 1, label: "1M", step: "month", stepmode: "backward" },
						{ count: 3, label: "3M", step: "month", stepmode: "backward" },
						{ count: 6, label: "6M", step: "month", stepmode: "backward" },
						{ count: 1, label: "YTD", step: "year", stepmode: "todate" },
						{ count: 1, label: "1Y", step: "year", stepmode: "backward" },
						{ step: "all", label: "All" },
					],
					bgcolor: "#0b0f14",
					activecolor: "#111827",
					font: { color: "#e5e7eb" },
				},
				rangeslider: { visible: false },
			},
			yaxis: { title: `${symbol} 일자별 가격 (USDT)`, titlefont: { color: "#e5e7eb" }, tickfont: { color: "#94a3b8" }, gridcolor: "#1f2a37", anchor: "x", domain: upperDomain, zeroline: false, autorange: yRange ? false : true, range: yRange || undefined, automargin: true },
			xaxis2: { matches: "x", domain: [0, 1], anchor: "y2", title: "일자별 기간", titlefont: { color: "#e5e7eb" }, tickfont: { color: "#94a3b8" }, gridcolor: "#1f2a37", showspikes: true, spikecolor: "#94a3b8", spikethickness: 1, spikedash: "dot", spikemode: "across", spikedistance: -1, automargin: true },
			yaxis2: { title: `${symbol} 일자별 김치프리미엄 (%)`, titlefont: { color: "#e5e7eb" }, tickfont: { color: "#94a3b8" }, gridcolor: "#1f2a37", domain: lowerDomain, zeroline: false, automargin: true },
			dragmode: "pan",
		};
	}, [series, hoverX, xRange, yRange, symbol, initialXRange]);

	const traces = useMemo(() => {
		return [
			{ x: series.date, y: series.usdt, customdata: series.kimchi, type: "scatter", mode: "lines", line: { color: "#10b981", width: 2, shape: "spline", smoothing: 0.6 }, fill: "tozeroy", fillcolor: "rgba(16,185,129,0.06)", name: `${symbol}USDT (Binance)`, yaxis: "y", xaxis: "x", hovertemplate: "%{x}<br>Price: %{y:.2f}<br><span style='display:inline-block;width:12px;height:2px;background:#f59e0b;margin-right:6px;vertical-align:middle'></span>Kimchi: %{customdata:.2f}%<extra></extra>" },
			{ x: series.date, y: series.kimchi, customdata: series.usdt, type: "scatter", mode: "lines", line: { color: "#f59e0b", width: 2, shape: "spline", smoothing: 0.6 }, fill: "tozeroy", fillcolor: "rgba(245,158,11,0.08)", name: "Kimchi %", yaxis: "y2", xaxis: "x2", hovertemplate: "%{x}<br><span style='display:inline-block;width:12px;height:2px;background:#f59e0b;margin-right:6px;vertical-align:middle'></span>Kimchi: %{y:.2f}%<br>Price: %{customdata:.2f}<extra></extra>" },
			{ x: series.date, y: series.date.map(() => 0), type: "scatter", mode: "lines", line: { color: "#6b7280", width: 1, dash: "dot" }, name: "0% baseline", yaxis: "y2", xaxis: "x2", showlegend: false, hoverinfo: "skip" },
		];
	}, [series, symbol]);

	const handleRelayout = (ev) => {
		// autorange 신호 → 완전 초기화(현재 심볼 데이터 범위)
		if (ev["xaxis.autorange"] === true || ev["yaxis.autorange"] === true) {
			setHoverX(null); setXRange(initialXRange || null); setYRange(initialYRange || null); setChartKey((k) => k + 1);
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
		}
		const yr0 = ev["yaxis.range[0]"]; const yr1 = ev["yaxis.range[1]"];
		if (yr0 && yr1) setYRange([yr0, yr1]);
	};

  return (
		<div className="min-h-screen bg-neutral-950 text-neutral-100">
			<header className="sticky top-0 z-20 backdrop-blur supports-[backdrop-filter]:bg-neutral-950/70 bg-neutral-950/80 border-b border-neutral-800">
				<div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
					<div className="flex items-center gap-3">
						<div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
						<h1 className="text-lg font-semibold tracking-tight">Kimchi Premium Analytics</h1>
					</div>
					<a className="text-xs text-neutral-400 hover:text-neutral-200" href="#">Docs</a>
				</div>
			</header>

			<main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
				<section className="grid grid-cols-1 md:grid-cols-3 gap-3">
					<div className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-4">
						<p className="text-xs text-neutral-400">Kimchi Premium (Daily)</p>
						<p className="text-2xl font-semibold mt-1">{data.length ? `${Number(data[data.length - 1].kimchi_pct).toFixed(2)}%` : "-"}</p>
						<p className="text-xs mt-2 text-neutral-400">USD/KRW: {data.length ? Number(data[data.length - 1].usdkrw).toLocaleString() : "-"}</p>
					</div>
					<div className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-4">
						<p className="text-xs text-neutral-400">BTC Dominance</p>
						<p className="text-2xl font-semibold mt-1">{dom != null ? `${dom.toFixed(2)}%` : "-"}</p>
						<div className="mt-2 relative h-3">
							<div className="absolute inset-0 rounded-full" style={{ background: `linear-gradient(90deg,#ef4444,#fb923c,#60a5fa,#1d4ed8)` }} />
							{dom != null && (
								<div className="absolute -top-3 text-[10px] leading-none" style={{ left: `${Math.max(0, Math.min(100, dom))}%`, transform: "translateX(-50%) rotate(180deg)" }}>
									<div className="text-neutral-100">▲</div>
								</div>
							)}
						</div>
						<p className="text-[10px] text-neutral-500 mt-1">{ts ? new Date(ts).toISOString().slice(0,19).replace('T',' ') : ''}</p>
					</div>
					<div className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-4">
						<p className="text-xs text-neutral-400">Greed Index</p>
						<p className="text-2xl font-semibold mt-1">{data.length ? (data[data.length - 1].greed ?? "-") : "-"}</p>
						<div className="mt-2 relative h-3">
							<div className="absolute inset-0 rounded-full" style={{ background: `linear-gradient(90deg,#1d4ed8,#60a5fa,#fb923c,#ef4444)` }} />
							{data.length && data[data.length - 1].greed != null && (
								<div className="absolute -top-3 text-[10px] leading-none" style={{ left: `${Math.max(0, Math.min(100, Number(data[data.length - 1].greed)))}%`, transform: "translateX(-50%) rotate(180deg)" }}>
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
					일일 데이터는 매일 오전 9시에 반영됩니다.
				</div>

				<section className="rounded-xl bg-neutral-900/60 border border-neutral-800 p-3">
				<div className="flex items-center justify-between px-1 pb-2">
					<div className="flex items-center gap-3">
						<h2 className="text-sm font-medium text-neutral-300">{symbol}USDT & Kimchi Premium</h2>
						<div className="text-[10px] text-neutral-400">x: 일자별 기간 · y(상): {symbol} 가격(USDT) · y(하): 김치프리미엄(%)</div>
					</div>
					<div className="text-[10px] text-neutral-400">드래그=팬 · 휠=줌</div>
	      </div>
				<Plot
					key={chartKey}
					data={traces}
					layout={layout}
					style={{ width: "100%" }}
					config={{ displayModeBar: true, responsive: true, scrollZoom: true, displaylogo: false, modeBarButtonsToRemove: ["select2d","lasso2d","toggleSpikelines"] }}
					onHover={(e) => { if (e?.points && e.points.length > 0) setHoverX(e.points[0].x); }}
					onUnhover={() => { setHoverX(null); }}
					onDoubleClick={() => { setHoverX(null); setXRange(initialXRange || null); setYRange(initialYRange || null); setChartKey((k) => k + 1); }}
					onRelayout={handleRelayout}
				/>
				</section>

			</main>
      </div>
	);
}
