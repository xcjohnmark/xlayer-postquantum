/** A Durable Object's storage, in memory. */
export function memory() {
  const kept = new Map<string, unknown>();
  const alarms: number[] = [];
  return {
    alarms,
    storage: {
      get: async <T>(key: string) => structuredClone(kept.get(key)) as T | undefined,
      put: async <T>(key: string, value: T) => void kept.set(key, structuredClone(value)),
      deleteAll: async () => kept.clear(),
      setAlarm: async (at: number) => void alarms.push(at),
    },
  };
}
