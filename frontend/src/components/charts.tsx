// Biểu đồ SVG đơn giản (không dùng thư viện ngoài). Màu lấy từ theme.css (lớp .chart-svg).

export type ChartDatum = { label: string; value: number | null; hint?: string };

const fmt = (v: number, digits = 2) => v.toFixed(digits);

/** Cột đứng. Giá trị null hiển thị cột mờ "chưa có". */
export function BarChart({
  data,
  max = 4,
  ticks = 4,
  digits = 2,
  height = 230,
}: {
  data: ChartDatum[];
  max?: number;
  ticks?: number;
  digits?: number;
  height?: number;
}) {
  const W = 560;
  const padL = 34;
  const padB = 38;
  const padT = 22;
  const plotH = height - padB - padT;
  const slot = (W - padL - 10) / Math.max(data.length, 1);
  const barW = Math.min(64, slot * 0.58);
  const y = (v: number) => padT + plotH - (Math.min(v, max) / max) * plotH;
  return (
    <svg className="chart-svg" viewBox={`0 0 ${W} ${height}`} role="img">
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = (max / ticks) * i;
        return (
          <g key={i}>
            <line className="grid" x1={padL} x2={W - 6} y1={y(v)} y2={y(v)} />
            <text x={padL - 6} y={y(v) + 4} textAnchor="end">
              {Number.isInteger(v) ? v : v.toFixed(1)}
            </text>
          </g>
        );
      })}
      {data.map((d, i) => {
        const cx = padL + slot * i + slot / 2;
        const has = d.value != null;
        const h = has ? Math.max(plotH - (y(d.value!) - padT), 2) : 14;
        return (
          <g key={d.label + i}>
            <rect
              className={`bar${has ? "" : " nodata"}`}
              x={cx - barW / 2}
              y={padT + plotH - h}
              width={barW}
              height={h}
              rx={5}
            />
            {has && (
              <text
                className="val"
                x={cx}
                y={padT + plotH - h - 6}
                textAnchor="middle"
              >
                {fmt(d.value!, digits)}
              </text>
            )}
            <text x={cx} y={height - 20} textAnchor="middle">
              {d.label}
            </text>
            {d.hint && (
              <text x={cx} y={height - 6} textAnchor="middle">
                {d.hint}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Đường xu hướng, bỏ qua điểm null. */
export function LineChart({
  data,
  max = 4,
  ticks = 4,
  height = 230,
  width = 560,
}: {
  data: ChartDatum[];
  max?: number;
  ticks?: number;
  height?: number;
  width?: number;
}) {
  const W = width;
  const padL = 34;
  const padB = 38;
  const padT = 22;
  const plotH = height - padB - padT;
  const slot = (W - padL - 20) / Math.max(data.length, 1);
  const x = (i: number) => padL + slot * i + slot / 2;
  const y = (v: number) => padT + plotH - (Math.min(v, max) / max) * plotH;
  const points = data
    .map((d, i) => (d.value == null ? null : { i, v: d.value }))
    .filter(Boolean) as { i: number; v: number }[];
  return (
    <svg className="chart-svg" viewBox={`0 0 ${W} ${height}`} role="img">
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = (max / ticks) * i;
        return (
          <g key={i}>
            <line className="grid" x1={padL} x2={W - 6} y1={y(v)} y2={y(v)} />
            <text x={padL - 6} y={y(v) + 4} textAnchor="end">
              {Number.isInteger(v) ? v : v.toFixed(1)}
            </text>
          </g>
        );
      })}
      {points.length > 1 && (
        <polyline
          className="line"
          points={points.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")}
        />
      )}
      {points.map((p) => (
        <g key={p.i}>
          <circle className="dot" cx={x(p.i)} cy={y(p.v)} r={6} />
          <text className="val" x={x(p.i)} y={y(p.v) - 12} textAnchor="middle">
            {fmt(p.v)}
          </text>
        </g>
      ))}
      {data.map((d, i) => (
        <g key={d.label + i}>
          <text x={x(i)} y={height - 20} textAnchor="middle">
            {d.label}
          </text>
          {d.hint && (
            <text x={x(i)} y={height - 6} textAnchor="middle">
              {d.hint}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/** Cột ngang: điểm tổng từng môn (thang 10). */
export function HBarChart({
  data,
  max = 10,
}: {
  data: (ChartDatum & { bad?: boolean })[];
  max?: number;
}) {
  const W = 560;
  const rowH = 34;
  const labelW = 190;
  const H = data.length * rowH + 8;
  return (
    <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img">
      {data.map((d, i) => {
        const top = i * rowH + 4;
        const w =
          d.value == null
            ? 0
            : ((W - labelW - 56) * Math.min(d.value, max)) / max;
        return (
          <g key={d.label + i}>
            <text x={0} y={top + 19}>
              {d.label.length > 26 ? `${d.label.slice(0, 25)}…` : d.label}
            </text>
            <rect
              className={`bar${d.value == null ? " nodata" : d.bad ? " bad" : ""}`}
              x={labelW}
              y={top + 5}
              width={d.value == null ? 14 : Math.max(w, 3)}
              height={20}
              rx={5}
            />
            <text
              className="val"
              x={labelW + (d.value == null ? 20 : Math.max(w, 3)) + 8}
              y={top + 20}
            >
              {d.value == null ? "chưa có" : fmt(d.value, 1)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
