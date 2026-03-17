import React from 'react';
import { View } from 'react-native';
import Svg, { Rect, Text as SvgText, Line } from 'react-native-svg';
import { Colors } from '../../constants/colors';

interface StudDiagramProps {
  studCount: number;
  studThicknessPx?: number;
  width?: number;
  height?: number;
  ocSpacingLabel?: string;
}

export function StudDiagram({
  studCount, studThicknessPx = 6,
  width = 320, height = 80,
  ocSpacingLabel,
}: StudDiagramProps) {
  const pad = 16;
  const wallW = width - pad * 2;
  const studH = 40;
  const yTop = (height - studH) / 2;

  const displayCount = Math.min(studCount, 14);
  const spacing = wallW / (displayCount - 1 || 1);

  const studs: number[] = [];
  for (let i = 0; i < displayCount; i++) {
    studs.push(pad + i * spacing - studThicknessPx / 2);
  }

  return (
    <View>
      <Svg width={width} height={height}>
        {/* Top plate */}
        <Rect x={pad} y={yTop - 6} width={wallW} height={6} fill={Colors.surfaceElevated} stroke={Colors.border} strokeWidth={1} />
        {/* Bottom plate */}
        <Rect x={pad} y={yTop + studH} width={wallW} height={6} fill={Colors.surfaceElevated} stroke={Colors.border} strokeWidth={1} />
        {/* Studs */}
        {studs.map((x, i) => (
          <Rect key={i} x={x} y={yTop} width={studThicknessPx} height={studH}
            fill={Colors.primary} opacity={0.8} rx={1} />
        ))}
        {/* OC label */}
        {ocSpacingLabel && displayCount >= 2 && (
          <>
            <Line
              x1={studs[0] + studThicknessPx / 2}
              y1={yTop - 14}
              x2={studs[1] + studThicknessPx / 2}
              y2={yTop - 14}
              stroke={Colors.textMuted}
              strokeWidth={1}
              strokeDasharray="3,2"
            />
            <SvgText
              x={(studs[0] + studs[1]) / 2 + studThicknessPx / 2}
              y={yTop - 17}
              fill={Colors.textMuted}
              fontSize={9}
              textAnchor="middle"
            >
              {ocSpacingLabel}
            </SvgText>
          </>
        )}
      </Svg>
    </View>
  );
}
