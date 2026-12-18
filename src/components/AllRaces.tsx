import { useState } from 'react'
import { ChevronDown, Clock3, UsersRound } from 'lucide-react'
import type { DashboardData, Game } from '@/types/dashboard'
import { getGameResults, getGameSource } from '@/lib/workbook'
import { ResultsTable } from './ResultsTable'

interface AllRacesProps {
  data: DashboardData
  games: Game[]
  totalGames: number
}

export function AllRaces({ data, games, totalGames }: AllRacesProps) {
  const [expanded, setExpanded] = useState<string | null>(games[0]?.id ?? null)

  if (!games.length) {
    return <div className="public-empty"><h2>No visible races</h2><p>Open Manage data and switch on Show for at least one game.</p></div>
  }

  return (
    <section className="races-section" aria-labelledby="races-heading">
      <div className="section-heading-row">
        <div>
          <p className="section-kicker">Race directory</p>
          <h2 id="races-heading">All visible races</h2>
        </div>
        <p>{games.length} of {totalGames} games shown</p>
      </div>
      <div className="race-list">
        {games.map((game) => {
          const results = getGameResults(data, game)
          const source = getGameSource(game)
          const isExpanded = expanded === game.id
          const typeLabel = source.kind === 'qualify' ? 'Qualifying' : source.kind === 'final' ? 'Final' : source.kind === 'unknown' ? 'Race' : 'Overall'
          const panelId = `race-panel-${game.id}`
          return (
            <article className={`race-card${isExpanded ? ' race-card--open' : ''}`} key={game.id}>
              <button className="race-card__trigger" onClick={() => setExpanded(isExpanded ? null : game.id)} aria-expanded={isExpanded} aria-controls={panelId}>
                <span className="race-card__number" aria-hidden="true">{String(games.indexOf(game) + 1).padStart(2, '0')}</span>
                <span className="race-card__main">
                  <span className="race-card__title-row"><strong>{game.title}</strong><span className="race-type">{typeLabel}</span></span>
                  <span className="race-card__description">{game.description || 'Race results'}</span>
                </span>
                <span className="race-card__meta">
                  {game.racingTime && <span><Clock3 size={15} aria-hidden="true" />{game.racingTime}</span>}
                  <span><UsersRound size={15} aria-hidden="true" />{results.length}</span>
                </span>
                <ChevronDown className="race-card__chevron" size={19} aria-hidden="true" />
              </button>
              {isExpanded && <div className="race-card__results" id={panelId}><ResultsTable results={results} label={`${game.title} ${game.description}`} compact /></div>}
            </article>
          )
        })}
      </div>
    </section>
  )
}
