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
import { calculateRafter, calcRafterUnitLength } from '../../../lib/calculators/roofing';
import { mmToIn, mmToFt } from '../../../lib/units/conversions';
import { formatImperial } from '../../../lib/units/formatters';

const PITCH_OPTIONS = [
  { value: '4', label: '4:12' },
  { value: '6', label: '6:12' },
  { value: '8', label: '8:12' },
  { value: '10', label: '10:12' },
  { value: '12', label: '12:12' },
];

export default function RafterScreen() {
  const { fmtLength, parseLength, lengthLabel, isImperial } = useUnits();

  const customPitchRef = useRef<TextInput>(null);
  const overhangRef = useRef<TextInput>(null);

  const [span, setSpan] = useState('');        // full building width
  const [pitchKey, setPitchKey] = useState('6');
  const [overhang, setOverhang] = useState('');
  const [customPitch, setCustomPitch] = useState('');

  const spanMm = parseLength(span);
  const overhangMm = parseLength(overhang);
  const pitchRise = customPitch ? parseFloat(customPitch) : parseFloat(pitchKey);

  const result = useMemo(() => {
    if (spanMm <= 0 || isNaN(pitchRise)) return null;
    return calculateRafter(spanMm, pitchRise, overhangMm);
  }, [spanMm, pitchRise, overhangMm]);

  const unitLenIn = isNaN(pitchRise) ? 0 : mmToIn(calcRafterUnitLength(pitchRise));

  return (
    <View style={styles.container}>
      <HeaderBar title="Rafter Cuts" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <InputField
            label="Building Width (full span)"
            value={span}
            onChangeText={setSpan}
            unitLabel={lengthLabel}
            returnKeyType="next"
            onSubmitEditing={() => customPitchRef.current?.focus()}
          />
          <Text style={styles.sectionLabel}>ROOF PITCH</Text>
          <Toggle options={PITCH_OPTIONS} value={pitchKey} onChange={setPitchKey} />
          <InputField
            ref={customPitchRef}
            label="Custom Pitch (rise per 12)"
            value={customPitch}
            onChangeText={setCustomPitch}
            placeholder="e.g. 6"
            hint="Overrides preset above"
            returnKeyType="next"
            onSubmitEditing={() => overhangRef.current?.focus()}
          />
          <InputField
            ref={overhangRef}
            label="Overhang (optional)"
            value={overhang}
            onChangeText={setOverhang}
            unitLabel={lengthLabel}
            returnKeyType="done"
          />
        </Card>

        {/* Unit length reference */}
        {!isNaN(pitchRise) && pitchRise > 0 && (
          <Card style={styles.card}>
            <Text style={styles.resultHeader}>UNIT LENGTH ({pitchRise}:12 PITCH)</Text>
            <ResultRow
              label={'Per 12" of run'}
              value={isImperial
                ? `${unitLenIn.toFixed(3)}"`
                : `${(unitLenIn * 25.4).toFixed(1)} mm`}
            />
          </Card>
        )}

        {result && (
          <Card style={styles.card} elevated>
            <Text style={styles.resultHeader}>RAFTER RESULTS</Text>
            <ResultRow label="Rafter Length" value={fmtLength(result.rafterLength)} accent />
            {overhangMm > 0 && (
              <ResultRow label="With Overhang" value={fmtLength(result.totalLength)} accent />
            )}
            <ResultRow label="Plumb Cut Angle" value={`${result.plumbCutAngle.toFixed(2)}°`} />
            <ResultRow label="Seat Cut Angle" value={`${result.seatCutAngle.toFixed(2)}°`} />
            <ResultRow label="Bird's Mouth Depth" value={fmtLength(result.birdsMouthDepth)} />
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
