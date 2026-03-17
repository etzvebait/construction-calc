import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Colors } from '../../constants/colors';

interface ResultRowProps {
  label: string;
  value: string;
  accent?: boolean;
  style?: ViewStyle;
  valueColor?: string;
}

export function ResultRow({ label, value, accent = false, style, valueColor }: ResultRowProps) {
  return (
    <View style={[styles.row, accent && styles.accentRow, style]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, accent && styles.accentValue, valueColor ? { color: valueColor } : null]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  accentRow: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderBottomWidth: 0,
    marginVertical: 4,
  },
  label: {
    color: Colors.textSecondary,
    fontSize: 14,
    flex: 1,
  },
  value: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
  },
  accentValue: {
    color: Colors.primary,
    fontSize: 18,
  },
});
