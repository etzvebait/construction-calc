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
import { calculateRakeWall } from '../../../lib/calculators/rakeWall';
import { LUMBER_SIZES, OC_SPACINGS_MM } from '../../../constants/lumber';
import { mmToFt } from '../../../lib/units/conversions';

const OC_OPTIONS = [
  { value: '12"', label: '12"' },
  { value: '16"', label: '16"' },
  { value: '24"', label: '24"' },
];

const PITCH_OPTIONS = [
  { value: '4', label: '4:12' },
  { value: '6', label: '6:12' },
  { value: '8', label: '8:12' },
  { value: '12', label: '12:12' },
];

export default function RakeWallScreen() {
  const { fmtLength, parseLength, lengthLabel } = useUnits();

  const studCountRef = useRef<TextInput>(null);
  const customPitchRef = useRef<TextInput>(null);

  const [startHeight, setStartHeight] = useState('');
  const [studCountStr, setStudCountStr] = useState('');
  const [ocKey, setOcKey] = useState('16"');
  const [pitchKey, setPitchKey] = useState('6');
  const [customPitch, setCustomPitch] = useState('');

  const startMm = parseLength(startHeight);
  const studCount = parseInt(studCountStr, 10) || 0;
  const ocSpacing = OC_SPACINGS_MM[ocKey as keyof typeof OC_SPACINGS_MM] ?? 406.4;
  const pitchRise = customPitch ? parseFloat(customPitch) : parseFloat(pitchKey);
  const studThickness = LUMBER_SIZES['2x4'].width;

  const result = useMemo(() => {
    if (startMm <= 0 || studCount <= 0) return null;
    return calculateRakeWall({ startHeight: startMm, pitchRise, studCount, ocSpacing, studThickness });
  }, [startMm, pitchRise, studCount, ocSpacing, studThickness]);

  return (
    <View style={styles.container}>
      <HeaderBar title="Rake Wall Studs" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <InputField
            label="Start Height (shortest stud)"
            value={startHeight}
            onChangeText={setStartHeight}
            unitLabel={lengthLabel}
            returnKeyType="next"
            onSubmitEditing={() => studCountRef.current?.focus()}
          />
          <InputField
            ref={studCountRef}
            label="Number of Studs"
            value={studCountStr}
            onChangeText={setStudCountStr}
            keyboardType="numeric"
            returnKeyType="next"
            onSubmitEditing={() => customPitchRef.current?.focus()}
          />
          <Text style={styles.sectionLabel}>OC SPACING</Text>
          <Toggle options={OC_OPTIONS} value={ocKey} onChange={setOcKey} />
          <Text style={styles.sectionLabel}>ROOF PITCH</Text>
          <Toggle options={PITCH_OPTIONS} value={pitchKey} onChange={setPitchKey} />
          <InputField
            ref={customPitchRef}
            label="Custom Pitch (rise per 12)"
            value={customPitch}
            onChangeText={setCustomPitch}
            placeholder="e.g. 6"
            hint="Overrides preset selection above"
            returnKeyType="done"
          />
        </Card>

        {result && (
          <>
            <Card style={styles.card} elevated>
              <Text style={styles.resultHeader}>SUMMARY</Text>
              <ResultRow label="Stud Count" value={`${result.studHeights.length}`} accent />
              <ResultRow label="Shortest Stud" value={fmtLength(result.shortestStud)} />
              <ResultRow label="Tallest Stud" value={fmtLength(result.tallestStud)} />
              <ResultRow label="Total Lumber" value={`${mmToFt(result.totalLumberLF).toFixed(1)} LF`} />
            </Card>
            <Card style={styles.card}>
              <Text style={styles.resultHeader}>STUD HEIGHTS</Text>
              {result.studHeights.map((h, i) => (
                <ResultRow key={i} label={`Stud ${i + 1}`} value={fmtLength(h)} />
              ))}
            </Card>
          </>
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
