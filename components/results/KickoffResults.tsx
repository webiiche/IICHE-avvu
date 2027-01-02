import { dateText, list, plural } from '@/lib/event-reports/format';
import { kickoffTables, ROUNDS, summariseKickoff, type KickoffBundle } from '@/lib/event-reports/kickoff';
import { KICKOFF_RESULTS } from '@/lib/event-reports/list';
import { loadResults, Matches, NoResults, PointsTable, ResultsPage, Summary, type ResultRow } from './ResultsPage';

export default async function KickoffResults() {
  const bundle = await loadResults<KickoffBundle>('get_kickoff_public_bundle');
  if (!bundle) return <ResultsPage href={KICKOFF_RESULTS} title="Kick Off"><NoResults /></ResultsPage>;
  const s = summariseKickoff(bundle);
  const through = new Set(s.qualified.map((t) => t.id));
  const row = (m: (typeof s.matches)[number]): ResultRow => {
    const [a, b] = [m.penalty_team1_score || 0, m.penalty_team2_score || 0];
    return {
      id: m.id, at: m.match_date, label: m.round === 'group' ? m.group_name ?? '' : ROUNDS[m.round] ?? m.round, one: m.team1_name, two: m.team2_name,
      score: m.completed ? `${m.team1_score} – ${m.team2_score}` : 'v', note: a + b > 0 ? `${a} – ${b} on penalties` : undefined,
      winner: !m.completed || !m.winner_team_id ? null : m.winner_team_id === m.team1_id ? 1 : 2,
    };
  };
  return (
    <ResultsPage href={KICKOFF_RESULTS} title={s.name}>
      <Summary
        ended={!!s.winner && s.played === s.matches.length}
        facts={`${s.playing} vs ${s.playing} football. ${plural(s.teams, 'team')} played ${s.played} matches and scored ${plural(s.goals, 'goal')}, from ${dateText(s.start)} to ${dateText(s.end)}. Venue: ${s.venue}.`}
        places={[['Winners', s.winner ? [s.winner] : []], ['Runners-up', s.runnerUp ? [s.runnerUp] : []], ['Second runners-up', s.secondRunnersUp]]}
      />
      {s.topScorers.length > 0 && <p className="lp-intro">Highest {s.topScorers.length > 1 ? 'goal scorers' : 'goal scorer'}: {list(s.topScorers.map((p) => `${p.name} (${p.team})`))}, with {plural(s.topScorers[0].goals, 'goal')}{s.topScorers.length > 1 ? ' each' : ''}.</p>}
      <h2 className="lp-small-heading">Knockout matches</h2>
      <Matches rows={[...s.knockout].reverse().map(row)} />
      <h2 className="lp-small-heading">Points tables</h2>
      <p>Teams in bold reached the knockout rounds.</p>
      <div className="lp-tables">
        {kickoffTables(bundle).map((g) => (
          <PointsTable
            key={g.group} title={g.group} first="Team"
            heads={[['P', 'Played'], ['W', 'Won'], ['D', 'Drawn'], ['L', 'Lost'], ['Goals', 'Goals scored and let in'], ['Pts', 'Points']]}
            rows={g.rows.map((r) => ({ key: r.id, name: r.name, strong: through.has(r.id), cells: [r.played, r.won, r.drawn, r.lost, `${r.scored}–${r.conceded}`, r.points] }))}
          />
        ))}
      </div>
      <h2 className="lp-small-heading">Group matches</h2>
      <Matches rows={s.matches.filter((m) => m.round === 'group').map(row)} />
    </ResultsPage>
  );
}
