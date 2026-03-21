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
import { calculateBlocking } from '../../../lib/calculators/blocking';
import { LUMBER_SIZES, OC_SPACINGS_MM } from '../../../constants/lumber';
import { mmToFt } from '../../../lib/units/conversions';

const OC_OPTIONS = [
  { value: '12"', label: '12"' },
  { value: '16"', label: '16"' },
  { value: '19.2"', label: '19.2"' },
  { value: '24"', label: '24"' },
];

const LUMBER_OPTIONS = [
  { value: '2x4', label: '2×4' },
  { value: '2x6', label: '2×6' },
];

const PLATE_OPTIONS = [
  { value: '1', label: 'Single' },
  { value: '2', label: 'Double' },
];

const BLOCKING_OPTIONS = [
  { value: '0', label: 'None' },
  { value: '1', label: '1 Row' },
  { value: '2', label: '2 Rows' },
];

export default function BlockingScreen() {
  const { fmtLength, parseLength, lengthLabel, system } = useUnits();

  const [wallLength, setWallLength] = useState('');
  const [wallHeight, setWallHeight] = useState('');
  const wallHeightRef = useRef<TextInput>(null);
  const [ocKey, setOcKey] = useState('16"');
  const [lumberKey, setLumberKey] = useState('2x4');
  const [topPlates, setTopPlates] = useState('2');
  const [bottomPlates, setBottomPlates] = useState('1');
  const [blockingRows, setBlockingRows] = useState('0');

  const wallLenMm = parseLength(wallLength);
  const wallHMm = parseLength(wallHeight) || 2438.4;
  const lumber = LUMBER_SIZES[lumberKey] ?? LUMBER_SIZES['2x4'];
  const ocSpacing = OC_SPACINGS_MM[ocKey as keyof typeof OC_SPACINGS_MM] ?? 406.4;

  const result = useMemo(() => {
    if (wallLenMm <= 0) return null;
    return calculateBlocking({
      wallLength: wallLenMm,
      wallHeight: wallHMm,
      studThickness: lumber.width,
      studDepth: lumber.depth,
      ocSpacing,
      topPlateCount: parseInt(topPlates, 10),
      bottomPlateCount: parseInt(bottomPlates, 10),
      blockingRows: parseInt(blockingRows, 10),
    });
  }, [wallLenMm, wallHMm, lumber, ocSpacing, topPlates, bottomPlates, blockingRows]);

  return (
    <View style={styles.container}>
      <HeaderBar title="Blocking & Studs" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <InputField label="Wall Length" value={wallLength} onChangeText={setWallLength} unitLabel={lengthLabel}
            returnKeyType="next" onSubmitEditing={() => wallHeightRef.current?.focus()} />
          <InputField ref={wallHeightRef} label="Wall Height" value={wallHeight} onChangeText={setWallHeight}
            unitLabel={lengthLabel} hint={`Default: ${system === 'imperial' ? "8'" : "2.438 m"}`} returnKeyType="done" />

          <Text style={styles.sectionLabel}>LUMBER SIZE</Text>
          <Toggle options={LUMBER_OPTIONS} value={lumberKey} onChange={setLumberKey} />

          <Text style={styles.sectionLabel}>OC SPACING</Text>
          <Toggle options={OC_OPTIONS} value={ocKey} onChange={setOcKey} />

          <Text style={styles.sectionLabel}>TOP PLATE</Text>
          <Toggle options={PLATE_OPTIONS} value={topPlates} onChange={setTopPlates} />

          <Text style={styles.sectionLabel}>BOTTOM PLATE</Text>
          <Toggle options={PLATE_OPTIONS} value={bottomPlates} onChange={setBottomPlates} />

          <Text style={styles.sectionLabel}>BLOCKING ROWS</Text>
          <Toggle options={BLOCKING_OPTIONS} value={blockingRows} onChange={setBlockingRows} />
        </Card>

        {result && (
          <Card style={styles.card} elevated>
            <Text style={styles.resultHeader}>MATERIAL TAKEOFF</Text>
            <ResultRow label="Stud Count" value={`${result.studCount}`} accent />
            <ResultRow label="Stud Length" value={fmtLength(result.studHeight)} />
            <ResultRow label="Blocking Pieces" value={`${result.blockingPieces}`} />
            <ResultRow label="Top Plate LF" value={`${mmToFt(result.topPlateLF).toFixed(1)} LF`} />
            <ResultRow label="Bottom Plate LF" value={`${mmToFt(result.bottomPlateLF).toFixed(1)} LF`} />
            <ResultRow label="Total Lumber" value={`${mmToFt(result.totalLumberLF).toFixed(1)} LF`} accent />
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
