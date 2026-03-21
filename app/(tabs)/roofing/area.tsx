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
import { calculateRoofArea } from '../../../lib/calculators/roofing';

const PITCH_OPTIONS = [
  { value: '4', label: '4:12' },
  { value: '6', label: '6:12' },
  { value: '8', label: '8:12' },
  { value: '12', label: '12:12' },
];

const WASTE_OPTIONS = [
  { value: '0.05', label: '5%' },
  { value: '0.10', label: '10%' },
  { value: '0.15', label: '15%' },
  { value: '0.20', label: '20%' },
];

export default function RoofAreaScreen() {
  const { fmtArea, parseLength, lengthLabel } = useUnits();

  const bLengthRef = useRef<TextInput>(null);

  const [bWidth, setBWidth] = useState('');
  const [bLength, setBLength] = useState('');
  const [pitchKey, setPitchKey] = useState('6');
  const [wasteKey, setWasteKey] = useState('0.10');

  const widthMm = parseLength(bWidth);
  const lengthMm = parseLength(bLength);
  const pitchRise = parseFloat(pitchKey);
  const wasteFactor = parseFloat(wasteKey);

  const result = useMemo(() => {
    if (widthMm <= 0 || lengthMm <= 0) return null;
    return calculateRoofArea(widthMm, lengthMm, pitchRise, wasteFactor);
  }, [widthMm, lengthMm, pitchRise, wasteFactor]);

  return (
    <View style={styles.container}>
      <HeaderBar title="Roof Area & Sheathing" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <InputField label="Building Width" value={bWidth} onChangeText={setBWidth} unitLabel={lengthLabel}
            returnKeyType="next" onSubmitEditing={() => bLengthRef.current?.focus()} />
          <InputField ref={bLengthRef} label="Building Length" value={bLength} onChangeText={setBLength} unitLabel={lengthLabel}
            returnKeyType="done" />

          <Text style={styles.sectionLabel}>ROOF PITCH</Text>
          <Toggle options={PITCH_OPTIONS} value={pitchKey} onChange={setPitchKey} />

          <Text style={styles.sectionLabel}>WASTE FACTOR</Text>
          <Toggle options={WASTE_OPTIONS} value={wasteKey} onChange={setWasteKey} />
        </Card>

        {result && (
          <Card style={styles.card} elevated>
            <Text style={styles.resultHeader}>RESULTS</Text>
            <ResultRow label="Footprint Area" value={fmtArea(result.footprint)} />
            <ResultRow label="Total Roof Area" value={fmtArea(result.totalArea)} accent />
            <ResultRow label="Sheets (4×8) Required" value={`${result.sheetCount}`} />
            <ResultRow label={`Sheets + ${(wasteFactor * 100).toFixed(0)}% Waste`}
              value={`${result.sheetsWithWaste}`} accent />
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
