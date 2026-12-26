export type FestivalId = 'pongal' | 'republic' | 'holi' | 'independence' | 'onam' | 'diwali';

export type Festival = {
  id: FestivalId;
  /** First and last day in India. */
  from: string;
  to: string;
  wish: string;
  /** The same wish in the language of the festival. */
  local?: { lang: string; text: string };
  line: string;
};

/**
 * Small themes: a banner on the dashboard, a coloured strip and button colour (app/festival-theme.css).
 * Most dates move every year, so add the next year here. Holi covers two days because calendars differ.
 * Keep them clear of Christmas and New Year.
 */
export const FESTIVALS: Festival[] = [
  { id: 'pongal', from: '2027-01-14', to: '2027-01-17', wish: 'Happy Pongal!', local: { lang: 'ta', text: 'இனிய பொங்கல் நல்வாழ்த்துகள்' }, line: 'May this harvest bring you good health and plenty.' },
  { id: 'republic', from: '2027-01-26', to: '2027-01-26', wish: 'Happy Republic Day!', local: { lang: 'hi', text: 'जय हिन्द' }, line: 'Honouring the Constitution that came into force in 1950.' },
  { id: 'holi', from: '2027-03-22', to: '2027-03-23', wish: 'Happy Holi!', local: { lang: 'hi', text: 'होली की हार्दिक शुभकामनाएँ' }, line: 'Have a bright, safe and colourful day.' },
  { id: 'independence', from: '2027-08-15', to: '2027-08-15', wish: 'Happy Independence Day!', local: { lang: 'hi', text: 'जय हिन्द' }, line: 'Remembering everyone who won our freedom.' },
  { id: 'onam', from: '2027-09-08', to: '2027-09-12', wish: 'Happy Onam!', local: { lang: 'ml', text: 'ഓണാശംസകൾ' }, line: 'Wishing you flowers, family and a full sadya.' },
  { id: 'diwali', from: '2027-10-27', to: '2027-10-29', wish: 'Happy Diwali!', local: { lang: 'ta', text: 'இனிய தீபாவளி நல்வாழ்த்துகள்' }, line: 'May your year be full of light. Celebrate safely.' },
];

export function festivalOn(day: string): Festival | null {
  return FESTIVALS.find((festival) => day >= festival.from && day <= festival.to) ?? null;
}
