/**
 * Meetings the signed-in member last loaded, kept in memory while the tab is open.
 * Pages show these at once and then replace them with a fresh copy.
 */
let last: { userId: string; rows: any[] } | null = null;

export function rememberMeetings(userId: string, rows: any[]) {
  last = { userId, rows };
}

export function recallMeetings(userId: string): any[] | null {
  return last?.userId === userId ? last.rows : null;
}

export function recallMeeting(userId: string, meetingId: string): any | null {
  return recallMeetings(userId)?.find((row) => row.id === meetingId) ?? null;
}
