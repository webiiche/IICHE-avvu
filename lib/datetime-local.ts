/** ISO time to the value of a datetime-local box, in this device's time zone. */
export function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** Value of a datetime-local box to ISO time. */
export function fromDatetimeLocal(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}
