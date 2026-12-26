/** Asks the public website to show the latest member details now, instead of after its usual five minutes. Never fails a save. */
export async function refreshWebsite(): Promise<void> {
  try {
    await fetch('/api/refresh-website', { method: 'POST' });
  } catch {
    // The website still updates by itself later.
  }
}
