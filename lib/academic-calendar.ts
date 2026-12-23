/** Amrita Coimbatore academic calendar, copied from the college PDF "Academic Calendar AY 2026 - 2027". */

export const ACADEMIC_YEAR = '2026-2027';

export type AcademicKind = 'holiday' | 'break' | 'exam';
export type AcademicDay = { kind: AcademicKind; title: string; detail?: string };

const NAMED_HOLIDAYS: Record<string, string> = {
  '2026-06-26': 'Muharram',
  '2026-08-15': 'Independence Day',
  '2026-08-25': 'First Onam',
  '2026-08-26': 'Thiruvonam / Milad Ul Nabi',
  '2026-09-04': 'Janmashtami',
  '2026-09-14': 'Ganesh Chaturthi',
  '2026-09-27': "Amma's Jayanthi",
  '2026-10-02': 'Gandhi Jayanthi',
  '2026-10-11': 'Navarathri begins',
  '2026-10-19': 'Ayudha Pooja, Saraswati Pooja',
  '2026-10-20': 'Vijayadashami',
  '2026-11-07': 'Diwali Eve',
  '2026-11-08': 'Diwali',
  '2026-12-25': 'Christmas',
  '2027-01-01': 'New Year',
  '2027-01-15': 'Pongal',
  '2027-01-16': 'Uzhavar Thirunal',
  '2027-01-22': 'Thaipoosam',
  '2027-01-26': 'Republic Day',
  '2027-03-10': 'Ramzan',
  '2027-03-26': 'Good Friday',
  '2027-04-08': 'Ugadi',
  '2027-04-14': 'Tamil New Year',
  '2027-04-15': 'Vishu',
  '2027-04-19': 'Mahavir Jayanthi',
  '2027-05-17': 'Bakrid',
  '2027-06-15': 'Muharram',
};

/** Days the college marks only as "Holiday": Sundays and the Saturdays that are off. */
const PLAIN_HOLIDAYS: Record<string, number[]> = {
  '2026-06': [7, 13, 14, 21, 27, 28],
  '2026-07': [4, 5, 12, 19, 25, 26],
  '2026-08': [2, 8, 9, 16, 22, 23, 30],
  '2026-09': [6, 12, 13, 20, 26],
  '2026-10': [3, 4, 18, 24, 25],
  '2026-11': [1, 9, 14, 15, 22, 28, 29],
  '2026-12': [6, 12, 13, 20, 26, 27],
  '2027-01': [2, 3, 10, 17, 24, 31],
  '2027-02': [7, 13, 14, 21, 27, 28],
  '2027-03': [7, 13, 14, 21, 27, 28],
  '2027-04': [4, 10, 11, 18, 24, 25],
  '2027-05': [1, 2, 8, 9, 16, 22, 23, 30],
  '2027-06': [6, 12, 13, 20, 26, 27],
};

/** No classes, though the college marks these as working days. */
const WINTER_BREAK: Record<string, number[]> = {
  '2027-01': [11, 12, 13, 14, 18, 19, 20, 21, 23, 25],
};

/** The college calendar gives only the day each exam starts, not the day it ends. */
const EXAM_STARTS: [day: string, title: string, who: string][] = [
  ['2026-08-17', 'Mid-term exams start', 'All higher semesters'],
  ['2026-09-15', 'Mid-term exams start', 'First year B.Tech, Int MSc, BSc (Honors), M Tech, MSc'],
  ['2026-09-21', 'Mid-term exams start', 'AISL I and II year'],
  ['2026-10-21', 'End semester exams start', 'All final years'],
  ['2026-10-26', 'End semester exams start', 'All third years'],
  ['2026-10-30', 'End semester exams start', 'All second years, UG and PG'],
  ['2026-11-10', 'End semester exams start', 'I year Int MSc, BSc (Honors), M Tech, MSc'],
  ['2026-11-18', 'End semester exams start', 'I year B.Tech, AISL II year'],
  ['2026-12-07', 'End semester exams start', 'AISL I and II year'],
  ['2027-02-01', 'Mid-term exams start', 'All higher semesters'],
  ['2027-02-15', 'Mid-term exams start', 'All first years, AISL II year'],
  ['2027-03-31', 'End semester exams start', 'IV year, III year, V year Int M.Sc'],
  ['2027-04-05', 'End semester exams start', 'II year'],
  ['2027-04-17', 'End semester exams start', 'I year Int MSc, BSc (Honors), M Tech, MSc'],
  ['2027-04-27', 'End semester exams start', 'I year B.Tech, AISL II year'],
];

function buildAcademicDays(): Map<string, AcademicDay> {
  const days = new Map<string, AcademicDay>();
  const addMonthDays = (source: Record<string, number[]>, entry: AcademicDay) => {
    for (const [month, dates] of Object.entries(source)) {
      for (const date of dates) days.set(`${month}-${String(date).padStart(2, '0')}`, entry);
    }
  };
  addMonthDays(PLAIN_HOLIDAYS, { kind: 'holiday', title: 'Holiday' });
  addMonthDays(WINTER_BREAK, { kind: 'break', title: 'Winter break' });
  for (const [day, title] of Object.entries(NAMED_HOLIDAYS)) days.set(day, { kind: 'holiday', title });
  for (const [day, title, detail] of EXAM_STARTS) days.set(day, { kind: 'exam', title, detail });
  return days;
}

const ACADEMIC_DAYS = buildAcademicDays();

/** What the college calendar says about a YYYY-MM-DD day, if anything. */
export function academicDay(day: string): AcademicDay | undefined {
  return ACADEMIC_DAYS.get(day);
}

export function academicDayKeys(kind: AcademicKind): string[] {
  return [...ACADEMIC_DAYS].filter(([, entry]) => entry.kind === kind).map(([day]) => day).sort();
}
