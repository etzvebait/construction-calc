import React, { useState, useMemo, useRef } from 'react';
import { TextInput } from 'react-native';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { Card } from '../../components/ui/Card';
import { InputField } from '../../components/ui/InputField';
import { ResultRow } from '../../components/ui/ResultRow';
import { HeaderBar } from '../../components/layout/HeaderBar';
import { StairDiagram } from '../../components/calculators/StairDiagram';
import { useUnits } from '../../hooks/useUnits';
import { calculateStairs } from '../../lib/calculators/stairs';
import { mmToFt, mmToM, mmToIn } from '../../lib/units/conversions';

export default function StairsScreen() {
  const { fmtLength, parseLength, lengthLabel, system, isImperial } = useUnits();

  const [totalRise, setTotalRise] = useState('');
  const [treadDepth, setTreadDepth] = useState('');
  const [headroom, setHeadroom] = useState('');

  const treadRef = useRef<TextInput>(null);
  const headroomRef = useRef<TextInput>(null);

  const riseMm = parseLength(totalRise);
  const treadMm = parseLength(treadDepth);
  const headMm = parseLength(headroom);

  const result = useMemo(() => {
    if (riseMm <= 0 || treadMm <= 0) return null;
    return calculateStairs({ totalRise: riseMm, treadDepth: treadMm, headroom: headMm });
  }, [riseMm, treadMm, headMm]);

  return (
    <View style={styles.container}>
      <HeaderBar title="Stair Calculator" />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <InputField
            label="Total Rise (floor to floor)"
            value={totalRise}
            onChangeText={setTotalRise}
            unitLabel={lengthLabel}
            hint={isImperial ? 'Enter decimal feet, e.g. 9 = 9\'' : 'Enter meters'}
            returnKeyType="next"
            onSubmitEditing={() => treadRef.current?.focus()}
          />
          <InputField
            ref={treadRef}
            label="Tread Depth"
            value={treadDepth}
            onChangeText={setTreadDepth}
            unitLabel={lengthLabel}
            hint={isImperial ? 'Min 10" → 0.833 ft' : 'Min 254 mm'}
            returnKeyType="next"
            onSubmitEditing={() => headroomRef.current?.focus()}
          />
          <InputField
            ref={headroomRef}
            label="Headroom Clearance (optional)"
            value={headroom}
            onChangeText={setHeadroom}
            unitLabel={lengthLabel}
            hint={isImperial ? 'Min 6\'8\" → 6.667 ft' : 'Min 2.032 m'}
            returnKeyType="done"
          />
        </Card>

        {result && (
          <>
            {/* Diagram */}
            <Card style={styles.card}>
              <StairDiagram
                riserCount={result.riserCount}
                riserHeight={isImperial ? mmToIn(result.riserHeight) / 12 : mmToM(result.riserHeight)}
                treadDepth={isImperial ? mmToIn(treadMm) / 12 : mmToM(treadMm)}
                width={340}
                height={180}
                unitLabel={lengthLabel}
              />
            </Card>

            {/* Code compliance */}
            <Card style={{ ...styles.card, borderLeftColor: result.codeCompliant ? Colors.success : Colors.error, borderLeftWidth: 4 } as any}>
              <Text style={[styles.codeStatus, { color: result.codeCompliant ? Colors.success : Colors.error }]}>
                {result.codeCompliant ? '✓ IRC Code Compliant' : '✗ Code Issues Found'}
              </Text>
              {result.codeIssues.map((issue, i) => (
                <Text key={i} style={styles.codeIssue}>• {issue}</Text>
              ))}
            </Card>

            {/* Results */}
            <Card style={styles.card} elevated>
              <Text style={styles.resultHeader}>RESULTS</Text>
              <ResultRow label="Riser Count" value={`${result.riserCount}`} accent />
              <ResultRow label="Riser Height" value={fmtLength(result.riserHeight)} />
              <ResultRow label="Total Run" value={fmtLength(result.totalRun)} />
              <ResultRow label="Stringer Length" value={fmtLength(result.stringerLength)} accent />
              <ResultRow label="Stair Angle" value={`${result.angle.toFixed(1)}°`} />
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
  codeStatus: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  codeIssue: { color: Colors.error, fontSize: 13, marginTop: 4 },
  resultHeader: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.5, marginBottom: 8,
  },
});
