import React, { useState, useMemo, useRef } from 'react';
import { TextInput } from 'react-native';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../../constants/colors';
import { Card } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/InputField';
import { ResultRow } from '../../../components/ui/ResultRow';
import { Toggle } from '../../../components/ui/Toggle';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { useUnits } from '../../../hooks/useUnits';
import { calculateHipRidge } from '../../../lib/calculators/roofing';
import { mmToIn } from '../../../lib/units/conversions';

const PITCH_OPTIONS = [
  { value: '4', label: '4:12' },
  { value: '6', label: '6:12' },
  { value: '8', label: '8:12' },
  { value: '12', label: '12:12' },
];

export default function HipRidgeScreen() {
  const { fmtLength, parseLength, lengthLabel, isImperial } = useUnits();

  const bLengthRef = useRef<TextInput>(null);

  const [bWidth, setBWidth] = useState('');
  const [bLength, setBLength] = useState('');
  const [pitchKey, setPitchKey] = useState('6');

  const widthMm = parseLength(bWidth);
  const lengthMm = parseLength(bLength);
  const pitchRise = parseFloat(pitchKey);

  const result = useMemo(() => {
    if (widthMm <= 0 || lengthMm <= 0) return null;
    return calculateHipRidge(widthMm, lengthMm, pitchRise);
  }, [widthMm, lengthMm, pitchRise]);

  const hipUnitIn = isImperial ? mmToIn(result?.hipUnitLength ?? 0) : 0;

  return (
    <View style={styles.container}>
      <HeaderBar title="Hip & Ridge" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <InputField label="Building Width (short side)" value={bWidth} onChangeText={setBWidth} unitLabel={lengthLabel}
            returnKeyType="next" onSubmitEditing={() => bLengthRef.current?.focus()} />
          <InputField ref={bLengthRef} label="Building Length (long side)" value={bLength} onChangeText={setBLength} unitLabel={lengthLabel}
            returnKeyType="done" />
          <Text style={styles.sectionLabel}>ROOF PITCH</Text>
          <Toggle options={PITCH_OPTIONS} value={pitchKey} onChange={setPitchKey} />
        </Card>

        {result && (
          <Card style={styles.card} elevated>
            <Text style={styles.resultHeader}>HIP & RIDGE RESULTS</Text>
            <ResultRow label="Ridge Board Length" value={fmtLength(result.ridgeLength)} accent />
            <ResultRow label="Hip Rafter Length" value={fmtLength(result.hipRafterLength)} accent />
            <ResultRow
              label={'Hip Unit Length (per 12")'}
              value={isImperial ? `${hipUnitIn.toFixed(3)}"` : `${result.hipUnitLength.toFixed(1)} mm`}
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
  card: { marginBottom: 12 },
  sectionLabel: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.2, marginTop: 12, marginBottom: 6,
  },
  resultHeader: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.5, marginBottom: 8,
  },
});
