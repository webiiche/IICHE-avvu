/**
 * Public results from the Kick Off and Smash Off website, which has its own database.
 * The address and key are the ones every visitor's browser gets there: they can only read what that site shows to everyone.
 */
const DB_URL = 'https://qqahaotlvwtmdcxsqdzh.supabase.co';
const PUBLIC_KEY = 'sb_publishable_2WGLFTqRUqBKBjpV_QBVRw_D1uu3gQh';

export async function readSportsBundle<T>(name: 'get_kickoff_public_bundle' | 'get_smashoff_public_bundle', /** Seconds a copy may be shared by all visitors. */ shareFor = 0): Promise<T> {
  const res = await fetch(`${DB_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: PUBLIC_KEY, 'content-type': 'application/json' },
    body: '{}',
    ...(shareFor ? { next: { revalidate: shareFor } } : { cache: 'no-store' as const }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Kick Off website answered ${res.status}`);
  return (await res.json()) as T;
}
