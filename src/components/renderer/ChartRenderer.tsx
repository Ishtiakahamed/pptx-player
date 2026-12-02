'use client';

import React from 'react';
import type { Chart, CommonChart } from 'pptxtojson';

interface ChartRendererProps {
  chart: Chart;
}

const DEFAULT_COLORS = ['#F09B68', '#5B8FF9', '#5AD8A6', '#F6BD16', '#E8684A', '#6DC8EC'];

function isCommonChart(chart: Chart): chart is CommonChart {
  return (
    chart.chartType !== 'scatterChart' &&
    chart.chartType !== 'bubbleChart' &&
    chart.chartType !== 'comboChart'
  );
}

export const ChartRenderer: React.FC<ChartRendererProps> = ({ chart }) => {
  const { width, height, chartType } = chart;

  if (!isCommonChart(chart) || !chart.data || chart.data.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center border border-black/15 bg-white/80 text-xs text-neutral-700 p-2 rounded">
        Chart ({chartType})
      </div>
    );
  }

  const seriesList = chart.data;
  const palette = chart.colors?.map((c, i) => c || DEFAULT_COLORS[i % DEFAULT_COLORS.length]) || DEFAULT_COLORS;
  const firstSeries = seriesList[0];
  const categories = firstSeries.values.map((v, idx) => firstSeries.xlabels?.[v.x] ?? String(idx + 1));
  const numCats = Math.max(categories.length, 1);

  if (chartType === 'pieChart' || chartType === 'pie3DChart' || chartType === 'doughnutChart') {
    const vals = firstSeries.values.map((v) => Math.max(0, v.y));
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.36;
    const innerR = chartType === 'doughnutChart' ? r * 0.52 : 0;

    let accAngle = -Math.PI / 2;
    const slices = vals.map((val, i) => {
      const angle = (val / total) * Math.PI * 2;
      const startAngle = accAngle;
      const endAngle = accAngle + angle;
      accAngle = endAngle;

      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = angle > Math.PI ? 1 : 0;

      const d =
        innerR > 0
          ? [
              `M ${cx + innerR * Math.cos(startAngle)} ${cy + innerR * Math.sin(startAngle)}`,
              `L ${x1} ${y1}`,
              `A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`,
              `L ${cx + innerR * Math.cos(endAngle)} ${cy + innerR * Math.sin(endAngle)}`,
              `A ${innerR} ${innerR} 0 ${largeArc} 0 ${cx + innerR * Math.cos(startAngle)} ${cy + innerR * Math.sin(startAngle)}`,
              'Z',
            ].join(' ')
          : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;

      return <path key={i} d={d} fill={palette[i % palette.length]} stroke="#fff" strokeWidth={1.5} />;
    });

    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        {slices}
      </svg>
    );
  }

  // Bar / Line / Area chart
  const padL = 48;
  const padR = 20;
  const padT = 20;
  const padB = 42;
  const plotW = Math.max(width - padL - padR, 40);
  const plotH = Math.max(height - padT - padB, 40);

  const allVals = seriesList.flatMap((s) => s.values.map((v) => v.y));
  const maxVal = Math.max(...allVals, 1);
  const minVal = Math.min(...allVals, 0);
  const range = maxVal - minVal || 1;

  const yToPx = (val: number) => padT + plotH - ((val - minVal) / range) * plotH;
  const zeroY = yToPx(0);

  const isLine = chartType === 'lineChart' || chartType === 'line3DChart' || chartType === 'areaChart';

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible select-none">
      {/* Horizontal gridlines */}
      {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
        const y = padT + plotH * (1 - t);
        const labelVal = minVal + range * t;
        return (
          <g key={idx}>
            <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="rgba(0,0,0,0.12)" strokeWidth={1} />
            <text
              x={padL - 6}
              y={y + 3}
              textAnchor="end"
              fontSize={10}
              fill="#444"
            >
              {Number.isInteger(labelVal) ? labelVal : labelVal.toFixed(1)}
            </text>
          </g>
        );
      })}

      {/* Axes */}
      <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="rgba(0,0,0,0.3)" strokeWidth={1} />
      <line x1={padL} y1={zeroY} x2={padL + plotW} y2={zeroY} stroke="rgba(0,0,0,0.3)" strokeWidth={1} />

      {/* Bars or Lines */}
      {isLine
        ? seriesList.map((series, sIdx) => {
            const color = palette[sIdx % palette.length];
            const pts = series.values.map((v, cIdx) => {
              const x = padL + ((cIdx + 0.5) / numCats) * plotW;
              const y = yToPx(v.y);
              return { x, y };
            });
            const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
            return (
              <g key={sIdx}>
                <polyline fill="none" stroke={color} strokeWidth={2.5} points={poly} />
                {pts.map((p, pIdx) => (
                  <circle key={pIdx} cx={p.x} cy={p.y} r={3.5} fill={color} stroke="#fff" strokeWidth={1} />
                ))}
              </g>
            );
          })
        : categories.map((_, cIdx) => {
            const groupW = plotW / numCats;
            const barGroupPad = groupW * 0.2;
            const availW = groupW - barGroupPad;
            const barW = Math.max(availW / seriesList.length - 2, 4);
            return seriesList.map((series, sIdx) => {
              const val = series.values[cIdx]?.y ?? 0;
              const y = val >= 0 ? yToPx(val) : zeroY;
              const h = Math.abs(yToPx(val) - zeroY);
              const x = padL + cIdx * groupW + barGroupPad / 2 + sIdx * (barW + 2);
              const color = palette[sIdx % palette.length];
              return (
                <rect
                  key={`${cIdx}-${sIdx}`}
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(h, 1)}
                  rx={2}
                  fill={color}
                />
              );
            });
          })}

      {/* Category X labels */}
      {categories.map((cat, cIdx) => {
        const x = padL + ((cIdx + 0.5) / numCats) * plotW;
        return (
          <text
            key={cIdx}
            x={x}
            y={padT + plotH + 16}
            textAnchor="middle"
            fontSize={10}
            fill="#333"
          >
            {cat.length > 18 ? `${cat.slice(0, 16)}…` : cat}
          </text>
        );
      })}
    </svg>
  );
};
