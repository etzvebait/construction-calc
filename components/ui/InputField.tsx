import React from 'react';
import {
  View, Text, TextInput, StyleSheet, ViewStyle,
} from 'react-native';
import { Colors } from '../../constants/colors';

interface InputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  unitLabel?: string;
  placeholder?: string;
  keyboardType?: 'numeric' | 'decimal-pad' | 'default';
  style?: ViewStyle;
  hint?: string;
  onSubmitEditing?: () => void;
  returnKeyType?: 'done' | 'next' | 'go' | 'search' | 'send';
}

export const InputField = React.forwardRef<TextInput, InputFieldProps>(function InputField(
  {
    label, value, onChangeText, unitLabel, placeholder,
    keyboardType = 'decimal-pad', style, hint, onSubmitEditing, returnKeyType = 'done',
  },
  ref,
) {
  return (
    <View style={[styles.container, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          ref={ref}
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder ?? '0'}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType}
          selectTextOnFocus
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          blurOnSubmit={returnKeyType !== 'next'}
        />
        {unitLabel ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unitLabel}</Text>
          </View>
        ) : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  label: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  input: {
    flex: 1,
    color: Colors.text,
    fontSize: 18,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  badge: {
    backgroundColor: Colors.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderLeftWidth: 1,
    borderLeftColor: Colors.border,
  },
  badgeText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  hint: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
});
