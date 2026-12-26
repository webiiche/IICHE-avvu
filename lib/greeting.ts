import { academicDay, academicDayKeys } from '@/lib/academic-calendar';
import { istDayKey } from '@/lib/portal-date';

/** Days people wish each other a happy one. Other holidays are only named. */
const HAPPY = ['Independence Day', 'First Onam', 'Thiruvonam', 'Janmashtami', 'Ganesh Chaturthi', 'Vijayadashami', 'Diwali', 'New Year', 'Pongal', 'Republic Day', 'Ugadi', 'Tamil New Year', 'Vishu'];

function shift(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

const isOff = (day: string) => ['holiday', 'break'].includes(academicDay(day)?.kind ?? '');
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });

/** The dashboard greeting in India: the time of day, and a line when the college calendar has something to say. */
export function greeting(now: Date = new Date()): { hello: string; line: string | null } {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(now));
  const hello = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : hour >= 17 && hour < 22 ? 'Good evening' : 'Hello';
  return { hello, line: dayLine(istDayKey(now)) };
}

function dayLine(today: string): string | null {
  const entry = academicDay(today);
  if (entry?.kind === 'holiday' && entry.title !== 'Holiday') {
    const happy = HAPPY.find((name) => entry.title === name || entry.title.startsWith(`${name} /`));
    if (happy) return `Happy ${happy.replace(/^First /, '')}!`;
    return entry.title === 'Christmas' ? 'Merry Christmas!' : `Today is ${entry.title}`;
  }

  // The calendar gives only the days exams start, and to whom. Wish from three days before to a week after.
  const exam = academicDayKeys('exam').filter((day) => day >= shift(today, -7) && day <= shift(today, 3)).sort(
    (a, b) => Math.abs(Date.parse(a) - Date.parse(today)) - Math.abs(Date.parse(b) - Date.parse(today)),
  )[0];
  if (exam) {
    const type = academicDay(exam)!.title.startsWith('Mid') ? 'Mid-term' : 'End semester';
    if (exam > today) return `${type} exams start ${exam === shift(today, 1) ? 'tomorrow' : `on ${weekday(exam)}`} for some batches. All the best!`;
    return 'All the best to everyone writing exams';
  }

  if (entry?.kind === 'break') return 'Enjoy the winter break';
  if (!isOff(today)) {
    let off = 0;
    while (off < 10 && isOff(shift(today, off + 1))) off += 1;
    if (off >= 3) return `${off} days off from tomorrow. Enjoy!`;
  }
  return null;
}
