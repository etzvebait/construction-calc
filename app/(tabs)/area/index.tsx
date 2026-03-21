import React, { useState, useMemo, useRef } from 'react';
import {
  ScrollView, View, Text, TouchableOpacity, StyleSheet, Alert, TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { Card } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/InputField';
import { ResultRow } from '../../../components/ui/ResultRow';
import { Button } from '../../../components/ui/Button';
import { Toggle } from '../../../components/ui/Toggle';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { useUnits } from '../../../hooks/useUnits';
import {
  triangleArea, squareArea, rectangleArea,
  pentagonArea, hexagonArea, lShapeArea,
} from '../../../lib/calculators/polygon';
import { mm2ToFt2, mm2ToM2 } from '../../../lib/units/conversions';

type ShapeKey = 'triangle' | 'square' | 'rectangle' | 'pentagon' | 'hexagon' | 'lshape';

const SHAPES: Array<{ key: ShapeKey; label: string; icon: string }> = [
  { key: 'triangle', label: 'Triangle', icon: '▲' },
  { key: 'square', label: 'Square', icon: '■' },
  { key: 'rectangle', label: 'Rectangle', icon: '▬' },
  { key: 'pentagon', label: 'Pentagon', icon: '⬠' },
  { key: 'hexagon', label: 'Hexagon', icon: '⬡' },
  { key: 'lshape', label: 'L-Shape', icon: '⌐' },
];

export default function AreaScreen() {
  const router = useRouter();
  const { system, fmtArea, fmtLength, parseLength, lengthLabel } = useUnits();
  const [shape, setShape] = useState<ShapeKey>('rectangle');
  const [inputs, setInputs] = useState<Record<string, string>>({});

  // Refs for each possible field across all shapes
  const bRef  = useRef<TextInput>(null);
  const cRef  = useRef<TextInput>(null);
  const heightRef = useRef<TextInput>(null);
  const ohRef = useRef<TextInput>(null);
  const cwRef = useRef<TextInput>(null);
  const chRef = useRef<TextInput>(null);

  function setInput(key: string, val: string) {
    setInputs((prev) => ({ ...prev, [key]: val }));
  }

  function getVal(key: string): number {
    return parseLength(inputs[key] ?? '');
  }

  const areaMm2 = useMemo(() => {
    switch (shape) {
      case 'triangle':
        return triangleArea(getVal('a'), getVal('b'), getVal('c'));
      case 'square':
        return squareArea(getVal('side'));
      case 'rectangle':
        return rectangleArea(getVal('width'), getVal('height'));
      case 'pentagon':
        return pentagonArea(getVal('side'));
      case 'hexagon':
        return hexagonArea(getVal('side'));
      case 'lshape':
        return lShapeArea(getVal('ow'), getVal('oh'), getVal('cw'), getVal('ch'));
      default:
        return 0;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, inputs, system]);

  return (
    <View style={styles.container}>
      <HeaderBar title="Polygon Area" right={
        <TouchableOpacity onPress={() => router.push('/(tabs)/area/canvas')}>
          <Text style={styles.canvasBtn}>Draw</Text>
        </TouchableOpacity>
      } />
      <ScrollView contentContainerStyle={styles.content}>
        {/* Shape selector */}
        <View style={styles.shapeRow}>
          {SHAPES.map((s) => (
            <TouchableOpacity
              key={s.key}
              style={[styles.shapeBtn, s.key === shape && styles.shapeBtnActive]}
              onPress={() => { setShape(s.key); setInputs({}); }}
              activeOpacity={0.8}
            >
              <Text style={styles.shapeIcon}>{s.icon}</Text>
              <Text style={[styles.shapeLabel, s.key === shape && styles.shapeLabelActive]}>
                {s.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Inputs */}
        <Card style={styles.card}>
          {shape === 'triangle' && (
            <>
              <InputField label="Side A" value={inputs.a ?? ''} onChangeText={(v) => setInput('a', v)} unitLabel={lengthLabel}
                returnKeyType="next" onSubmitEditing={() => bRef.current?.focus()} />
              <InputField ref={bRef} label="Side B" value={inputs.b ?? ''} onChangeText={(v) => setInput('b', v)} unitLabel={lengthLabel}
                returnKeyType="next" onSubmitEditing={() => cRef.current?.focus()} />
              <InputField ref={cRef} label="Side C" value={inputs.c ?? ''} onChangeText={(v) => setInput('c', v)} unitLabel={lengthLabel}
                returnKeyType="done" />
            </>
          )}
          {shape === 'square' && (
            <InputField label="Side Length" value={inputs.side ?? ''} onChangeText={(v) => setInput('side', v)} unitLabel={lengthLabel}
              returnKeyType="done" />
          )}
          {shape === 'rectangle' && (
            <>
              <InputField label="Width" value={inputs.width ?? ''} onChangeText={(v) => setInput('width', v)} unitLabel={lengthLabel}
                returnKeyType="next" onSubmitEditing={() => heightRef.current?.focus()} />
              <InputField ref={heightRef} label="Height / Length" value={inputs.height ?? ''} onChangeText={(v) => setInput('height', v)} unitLabel={lengthLabel}
                returnKeyType="done" />
            </>
          )}
          {(shape === 'pentagon' || shape === 'hexagon') && (
            <InputField label="Side Length" value={inputs.side ?? ''} onChangeText={(v) => setInput('side', v)} unitLabel={lengthLabel}
              returnKeyType="done" />
          )}
          {shape === 'lshape' && (
            <>
              <InputField label="Outer Width" value={inputs.ow ?? ''} onChangeText={(v) => setInput('ow', v)} unitLabel={lengthLabel}
                returnKeyType="next" onSubmitEditing={() => ohRef.current?.focus()} />
              <InputField ref={ohRef} label="Outer Height" value={inputs.oh ?? ''} onChangeText={(v) => setInput('oh', v)} unitLabel={lengthLabel}
                returnKeyType="next" onSubmitEditing={() => cwRef.current?.focus()} />
              <InputField ref={cwRef} label="Cut Width" value={inputs.cw ?? ''} onChangeText={(v) => setInput('cw', v)} unitLabel={lengthLabel}
                returnKeyType="next" onSubmitEditing={() => chRef.current?.focus()} />
              <InputField ref={chRef} label="Cut Height" value={inputs.ch ?? ''} onChangeText={(v) => setInput('ch', v)} unitLabel={lengthLabel}
                returnKeyType="done" />
            </>
          )}
        </Card>

        {/* Results */}
        {areaMm2 > 0 && (
          <Card style={styles.card} elevated>
            <Text style={styles.resultHeader}>RESULT</Text>
            <ResultRow label="Area" value={fmtArea(areaMm2)} accent />
            <ResultRow
              label={system === 'imperial' ? 'Square Feet' : 'Square Meters'}
              value={system === 'imperial'
                ? `${mm2ToFt2(areaMm2).toFixed(2)} ft²`
                : `${mm2ToM2(areaMm2).toFixed(3)} m²`}
            />
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32 },
  canvasBtn: { color: Colors.primary, fontWeight: '700', fontSize: 14 },
  shapeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  shapeBtn: {
    backgroundColor: Colors.surface,
    borderRadius: 8, padding: 10, alignItems: 'center', minWidth: 80,
    borderWidth: 1, borderColor: Colors.border,
  },
  shapeBtnActive: { borderColor: Colors.area, backgroundColor: Colors.surfaceElevated },
  shapeIcon: { fontSize: 20, marginBottom: 2 },
  shapeLabel: { color: Colors.textSecondary, fontSize: 11, fontWeight: '600' },
  shapeLabelActive: { color: Colors.area },
  card: { marginBottom: 12 },
  resultHeader: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.5, marginBottom: 8,
  },
});
