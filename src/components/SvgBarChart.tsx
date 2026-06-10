import React from 'react';
import { View } from 'react-native';
import Svg, { Rect, Line, Polyline, Text as SvgText, G } from 'react-native-svg';
import { colors, font } from '../theme';

interface Props {
  values: number[];
  labels: string[];
  goal?: number; // 一定の目標ライン（水平）
  goalLine?: number[]; // バケットごとの目標（傾斜ライン）。指定時は goal より優先
  color: string;
  width: number;
  height?: number; // バー領域の高さ
}

export const SvgBarChart: React.FC<Props> = ({
  values,
  labels,
  goal,
  goalLine,
  color,
  width,
  height = 150,
}) => {
  const labelH = 18;
  const topPad = 8;
  const n = Math.max(values.length, 1);
  const slot = width / n;
  const barWidth = Math.max(4, Math.min(slot * 0.62, 30));
  const max = Math.max(...values, goal ?? 0, ...(goalLine ?? []), 1);
  const chartH = height;
  const totalH = chartH + labelH + topPad;

  const labelStep = Math.ceil(n / 9);
  const y = (v: number) => topPad + chartH * (1 - v / max);
  const goalAt = (i: number) => (goalLine ? goalLine[i] : goal ?? 0);

  return (
    <View>
      <Svg width={width} height={totalH}>
        {/* 目標ライン（傾斜 or 水平） */}
        {goalLine && goalLine.length > 0 ? (
          <G>
            <Polyline
              points={goalLine.map((g, i) => `${i * slot + slot / 2},${y(g)}`).join(' ')}
              fill="none"
              stroke={colors.subtext}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <SvgText
              x={width - 2}
              y={y(goalLine[goalLine.length - 1]) - 4}
              fontSize={font.tiny}
              fill={colors.subtext}
              textAnchor="end"
            >
              目標
            </SvgText>
          </G>
        ) : goal && goal > 0 && goal <= max ? (
          <G>
            <Line
              x1={0}
              y1={y(goal)}
              x2={width}
              y2={y(goal)}
              stroke={colors.subtext}
              strokeWidth={1}
              strokeDasharray="5 4"
            />
            <SvgText x={width - 2} y={y(goal) - 4} fontSize={font.tiny} fill={colors.subtext} textAnchor="end">
              目標
            </SvgText>
          </G>
        ) : null}

        {values.map((v, i) => {
          const barH = chartH * (v / max);
          const x = i * slot + (slot - barWidth) / 2;
          const g = goalAt(i);
          const over = g ? v > g * 1.15 : false;
          return (
            <G key={i}>
              <Rect
                x={x}
                y={topPad + chartH - barH}
                width={barWidth}
                height={Math.max(barH, v > 0 ? 2 : 0)}
                rx={3}
                fill={over ? colors.overshoot : color}
                opacity={v > 0 ? 1 : 0.25}
              />
              {i % labelStep === 0 ? (
                <SvgText
                  x={i * slot + slot / 2}
                  y={totalH - 4}
                  fontSize={font.tiny}
                  fill={colors.subtext}
                  textAnchor="middle"
                >
                  {labels[i]}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </Svg>
    </View>
  );
};
