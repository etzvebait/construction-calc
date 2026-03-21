import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { MIGRATIONS } from '../lib/db/schema';

// Only import SQLite types on native — avoids crash on web
type SQLiteDB = import('expo-sqlite').SQLiteDatabase;

let dbInstance: SQLiteDB | null = null;

export function useDatabase() {
  const isWeb = Platform.OS === 'web';

  // On web, db stays null — all db functions handle null gracefully
  const [db, setDb] = useState<SQLiteDB | null>(isWeb ? null : dbInstance);
  const [isReady, setIsReady] = useState(isWeb || dbInstance !== null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (isWeb) return; // Web uses localStorage, no SQLite needed
    if (dbInstance) {
      setDb(dbInstance);
      setIsReady(true);
      return;
    }

    let mounted = true;
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const SQLite = require('expo-sqlite') as typeof import('expo-sqlite');
        const database = await SQLite.openDatabaseAsync('construction-calc.db');
        await database.execAsync('PRAGMA journal_mode = WAL;');
        await database.execAsync('PRAGMA foreign_keys = ON;');
        for (const migration of MIGRATIONS) {
          try {
            await database.execAsync(migration);
          } catch {
            // Migration already applied (e.g. column already exists)
          }
        }
        dbInstance = database;
        if (mounted) {
          setDb(database);
          setIsReady(true);
        }
      } catch (e) {
        if (mounted) setError(e as Error);
      }
    })();

    return () => { mounted = false; };
  }, [isWeb]);

  return { db, isReady, error };
}
