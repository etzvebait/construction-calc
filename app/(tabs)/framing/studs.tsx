import React, { useState, useMemo, useRef } from 'react';
import { TextInput } from 'react-native';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../../constants/colors';
import { Card } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/InputField';
import { ResultRow } from '../../../components/ui/ResultRow';
import { Toggle } from '../../../components/ui/Toggle';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { StudDiagram } from '../../../components/calculators/StudDiagram';
import { useUnits } from '../../../hooks/useUnits';
import { calculateStuds } from '../../../lib/calculators/studs';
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

export default function StudsScreen() {
  const { fmtLength, parseLength, lengthLabel, system } = useUnits();

  const [wallLength, setWallLength] = useState('');
  const [ocKey, setOcKey] = useState<string>('16"');
  const wallHeightRef = useRef<TextInput>(null);
  const [lumberKey, setLumberKey] = useState<string>('2x4');
  const [wallHeight, setWallHeight] = useState('');

  const wallLenMm = parseLength(wallLength);
  const wallHMm = parseLength(wallHeight) || 2438.4;
  const studThickness = LUMBER_SIZES[lumberKey]?.width ?? 38.1;
  const ocSpacing = OC_SPACINGS_MM[ocKey as keyof typeof OC_SPACINGS_MM] ?? 406.4;

  const result = useMemo(() => {
    if (wallLenMm <= 0) return null;
    return calculateStuds(wallLenMm, studThickness, ocSpacing, wallHMm);
  }, [wallLenMm, studThickness, ocSpacing, wallHMm]);

  return (
    <View style={styles.container}>
      <HeaderBar title="Stud Spacing" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <InputField
            label="Wall Length"
            value={wallLength}
            onChangeText={setWallLength}
            unitLabel={lengthLabel}
            returnKeyType="next"
            onSubmitEditing={() => wallHeightRef.current?.focus()}
          />
          <Text style={styles.sectionLabel}>LUMBER SIZE</Text>
          <Toggle options={LUMBER_OPTIONS} value={lumberKey} onChange={setLumberKey} />
          <Text style={styles.sectionLabel} />
          <Text style={styles.sectionLabel}>ON-CENTER SPACING</Text>
          <Toggle options={OC_OPTIONS} value={ocKey} onChange={setOcKey} />
          <Text style={styles.sectionLabel} />
          <InputField
            ref={wallHeightRef}
            label="Wall Height (optional)"
            value={wallHeight}
            onChangeText={setWallHeight}
            unitLabel={lengthLabel}
            hint={`Default: ${system === 'imperial' ? "8'" : "2.438 m"}`}
            returnKeyType="done"
          />
        </Card>

        {result && (
          <>
            {/* SVG Diagram */}
            <Card style={styles.card}>
              <StudDiagram
                studCount={result.studCount}
                width={340}
                ocSpacingLabel={ocKey}
              />
            </Card>

            {/* Results */}
            <Card style={styles.card} elevated>
              <Text style={styles.resultHeader}>RESULTS</Text>
              <ResultRow label="Stud Count" value={`${result.studCount}`} accent />
              <ResultRow label="Bays" value={`${result.bays}`} />
              <ResultRow label="First Bay (inside)" value={fmtLength(result.firstBay)} />
              <ResultRow label="Typical Bay (inside)" value={fmtLength(result.typicalBay)} />
              <ResultRow label="Last Bay (inside)" value={fmtLength(result.lastBay)} />
              <ResultRow label="OC Spacing" value={fmtLength(ocSpacing)} />
              <ResultRow
                label="Total Lumber"
                value={`${mmToFt(result.totalLumberLF).toFixed(1)} LF`}
              />
            </Card>

            {/* All bays detail */}
            {result.allBayGaps.length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.resultHeader}>ALL BAY GAPS</Text>
                {result.allBayGaps.map((gap, i) => (
                  <ResultRow key={i} label={`Bay ${i + 1}`} value={fmtLength(gap)} />
                ))}
              </Card>
            )}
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
