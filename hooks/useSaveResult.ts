import { useState, useCallback } from 'react';
import { useDatabase } from './useDatabase';
import { useSettingsStore } from '../store/useSettingsStore';
import { saveResult } from '../lib/db/projects';
import type { CalculatorType } from '../types/calculators';

interface SaveOptions {
  calculatorType: CalculatorType;
  label: string;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown>;
  notes?: string;
}

export function useSaveResult() {
  const { db } = useDatabase();
  const unitSystem = useSettingsStore((s) => s.unitSystem);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(
    async (projectId: string, options: SaveOptions) => {
      if (!db) return null;
      setSaving(true);
      setError(null);
      try {
        const result = await saveResult(db, {
          projectId,
          calculatorType: options.calculatorType,
          label: options.label,
          inputsJson: JSON.stringify(options.inputs),
          outputsJson: JSON.stringify(options.outputs),
          unitSystem,
          notes: options.notes ?? '',
        });
        return result;
      } catch (e) {
        setError((e as Error).message);
        return null;
      } finally {
        setSaving(false);
      }
    },
    [db, unitSystem]
  );

  return { save, saving, error };
}
