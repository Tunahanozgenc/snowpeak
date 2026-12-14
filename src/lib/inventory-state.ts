export function updateRecordById<T extends { id: string }>(
  records: T[],
  id: string,
  update: (record: T) => T
): T[] {
  return records.map((record) => (record.id === id ? update(record) : record));
}
