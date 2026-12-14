/** Deep copy of plain JSON data. Works on every JS runtime (unlike structuredClone). */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
