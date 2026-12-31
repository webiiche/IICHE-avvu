import { dateText } from '@/lib/event-reports/format';
import { SMASHOFF_RESULTS } from '@/lib/event-reports/list';
import { setsOf, summariseSmashoff, type SmashoffBundle } from '@/lib/event-reports/smashoff';
import { loadResults, Matches, NoResults, PointsTable, ResultsPage, Summary } from './ResultsPage';

export default async function SmashoffResults() {
  const bundle = await loadResults<SmashoffBundle>('get_smashoff_public_bundle');
  if (!bundle) return <ResultsPage href={SMASHOFF_RESULTS} title="Smash Off"><NoResults /></ResultsPage>;
  const s = summariseSmashoff(bundle);
  return (
    <ResultsPage href={SMASHOFF_RESULTS} title={s.name}>
      <Summary
        ended={!!s.winner && s.played === s.matches.length}
        facts={`Women's singles badminton. ${s.players} players played ${s.played} matches, ${s.first === s.last ? `on ${dateText(s.first)}` : `from ${dateText(s.first)} to ${dateText(s.last)}`}. Venue: ${s.venue}.`}
        places={[['Winner', s.winner ? [s.winner] : []], ['Runner-up', s.runnerUp ? [s.runnerUp] : []], ['Second runner-up', s.secondRunnersUp]]}
      />
      <h2 className="lp-small-heading">Matches</h2>
      <p>The score is the number of sets won.</p>
      <Matches
        rows={[...s.matches].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map((m) => {
          const { won, points } = setsOf(m);
          const done = m.status === 'completed';
          return {
            id: `${m.player1_id}-${m.player2_id}-${m.no}`, at: m.at, label: m.round, one: m.player1_name ?? '', two: m.player2_name ?? '',
            score: done ? `${won[0]} – ${won[1]}` : 'v', note: m.end_reason === 'walkover' ? 'Walkover' : points.map(([a, b]) => `${a}–${b}`).join(', ') || undefined,
            winner: !done || !m.winner_id ? null : m.winner_id === m.player1_id ? 1 : 2,
          };
        })}
      />
      <h2 className="lp-small-heading">Points table</h2>
      <PointsTable
        title="All matches, the final included" first="Player"
        heads={[['P', 'Played'], ['W', 'Won'], ['L', 'Lost'], ['Sets', 'Sets won and lost'], ['Pts', 'Points']]}
        rows={s.table.map((r) => ({ key: r.name, name: r.name, cells: [r.played, r.won, r.played - r.won, `${r.setsWon}–${r.setsLost}`, r.points] }))}
      />
    </ResultsPage>
  );
}
