import React, { useState, useMemo } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../../constants/colors';
import { Card } from '../../../components/ui/Card';
import { InputField } from '../../../components/ui/InputField';
import { ResultRow } from '../../../components/ui/ResultRow';
import { Toggle } from '../../../components/ui/Toggle';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { calculateRoofPitch } from '../../../lib/calculators/roofing';

type Mode = 'pitch_to_angle' | 'angle_to_pitch';

export default function PitchScreen() {
  const [mode, setMode] = useState<Mode>('pitch_to_angle');
  const [pitchStr, setPitchStr] = useState('');
  const [angleStr, setAngleStr] = useState('');

  const result = useMemo(() => {
    if (mode === 'pitch_to_angle') {
      const p = parseFloat(pitchStr);
      if (!isNaN(p) && p >= 0) return calculateRoofPitch(p);
    } else {
      const a = parseFloat(angleStr);
      if (!isNaN(a) && a > 0 && a < 90) {
        const rise = 12 * Math.tan((a * Math.PI) / 180);
        return calculateRoofPitch(rise);
      }
    }
    return null;
  }, [mode, pitchStr, angleStr]);

  return (
    <View style={styles.container}>
      <HeaderBar title="Roof Pitch" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text style={styles.sectionLabel}>CONVERSION MODE</Text>
          <Toggle
            options={[
              { value: 'pitch_to_angle', label: 'Pitch → Angle' },
              { value: 'angle_to_pitch', label: 'Angle → Pitch' },
            ]}
            value={mode}
            onChange={setMode}
          />

          {mode === 'pitch_to_angle' ? (
            <InputField
              label={'Pitch Rise (per 12" run)'}
              value={pitchStr}
              onChangeText={setPitchStr}
              placeholder="e.g. 6"
              hint="Enter rise — e.g. 6 for 6:12"
              style={{ marginTop: 16 }}
              returnKeyType="done"
            />
          ) : (
            <InputField
              label="Roof Angle"
              value={angleStr}
              onChangeText={setAngleStr}
              placeholder="e.g. 26.57"
              unitLabel="°"
              hint="Enter angle in degrees"
              style={{ marginTop: 16 }}
              returnKeyType="done"
            />
          )}
        </Card>

        {result && (
          <Card style={styles.card} elevated>
            <Text style={styles.resultHeader}>ROOF PITCH RESULTS</Text>
            <ResultRow label="Pitch" value={`${result.pitch.toFixed(2)}:12`} accent />
            <ResultRow label="Angle" value={`${result.angle.toFixed(2)}°`} accent />
            <ResultRow label="Slope Multiplier" value={result.multiplier.toFixed(4)} />
            <ResultRow label="% Grade" value={`${((result.pitch / 12) * 100).toFixed(1)}%`} />
          </Card>
        )}

        {/* Reference table */}
        <Card style={styles.card}>
          <Text style={styles.resultHeader}>COMMON PITCHES</Text>
          {[3, 4, 5, 6, 7, 8, 9, 10, 12].map((p) => {
            const r = calculateRoofPitch(p);
            return (
              <ResultRow
                key={p}
                label={`${p}:12`}
                value={`${r.angle.toFixed(1)}° · ×${r.multiplier.toFixed(3)}`}
              />
            );
          })}
        </Card>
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
    letterSpacing: 1.2, marginBottom: 6,
  },
  resultHeader: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.5, marginBottom: 8,
  },
});
