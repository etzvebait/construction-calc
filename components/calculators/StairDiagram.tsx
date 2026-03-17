import React from 'react';
import { View } from 'react-native';
import Svg, { Line, Text as SvgText, Rect, Path } from 'react-native-svg';
import { Colors } from '../../constants/colors';

interface StairDiagramProps {
  riserCount: number;
  riserHeight: number;  // display unit
  treadDepth: number;   // display unit
  width?: number;
  height?: number;
  unitLabel?: string;
}

export function StairDiagram({
  riserCount, riserHeight, treadDepth,
  width = 300, height = 200, unitLabel = 'ft',
}: StairDiagramProps) {
  const pad = 40;
  const w = width - pad * 2;
  const h = height - pad * 2;

  const steps = Math.min(riserCount, 8);
  const stepW = w / steps;
  const stepH = h / steps;

  const points: string[] = [];
  points.push(`${pad},${pad + h}`);
  for (let i = 0; i < steps; i++) {
    const x = pad + i * stepW;
    const y = pad + h - (i + 1) * stepH;
    points.push(`${x},${pad + h - i * stepH}`);
    points.push(`${x + stepW},${pad + h - i * stepH}`);
    if (i === steps - 1) points.push(`${x + stepW},${y}`);
  }
  points.push(`${pad + w},${pad}`);

  return (
    <View>
      <Svg width={width} height={height}>
        {/* Stair profile */}
        <Path
          d={`M ${points.join(' L ')} L ${pad},${pad + h} Z`}
          fill={Colors.surfaceElevated}
          stroke={Colors.primary}
          strokeWidth={2}
        />
        {/* Labels */}
        <SvgText
          x={pad / 2}
          y={pad + h / 2}
          fill={Colors.textSecondary}
          fontSize={10}
          textAnchor="middle"
          transform={`rotate(-90, ${pad / 2}, ${pad + h / 2})`}
        >
          {`Rise: ${riserHeight.toFixed(3)} ${unitLabel}`}
        </SvgText>
        <SvgText
          x={pad + w / 2}
          y={pad + h + 20}
          fill={Colors.textSecondary}
          fontSize={10}
          textAnchor="middle"
        >
          {`Tread: ${treadDepth.toFixed(3)} ${unitLabel}`}
        </SvgText>
      </Svg>
    </View>
  );
}
