import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Clock3, Pause, Play, UsersRound } from 'lucide-react'
import type { DashboardData, Game } from '@/types/dashboard'
import { getGameResults, getGameSource } from '@/lib/workbook'
import { ResultsTable } from './ResultsTable'

interface LiveLeaderboardProps {
  data: DashboardData
  games: Game[]
}

export function LiveLeaderboard({ data, games }: LiveLeaderboardProps) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [remaining, setRemaining] = useState(12)
  const currentIndex = games.length ? Math.min(index, games.length - 1) : 0

  useEffect(() => {
    if (paused || games.length < 2) return
    const timer = window.setTimeout(() => {
      if (remaining <= 1) {
        setIndex((currentIndex + 1) % games.length)
        setRemaining(12)
      } else {
        setRemaining((value) => value - 1)
      }
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [paused, games.length, remaining, currentIndex])

  if (!games.length) {
    return <div className="public-empty"><h2>No visible races</h2><p>Open Manage data and switch on Show for at least one game.</p></div>
  }

  const game = games[currentIndex]
  const results = getGameResults(data, game)
  const source = getGameSource(game)
  const typeLabel = source.kind === 'qualify' ? 'Qualifying' : source.kind === 'final' ? 'Group final' : 'Overall results'
  const move = (direction: number) => {
    setRemaining(12)
    setIndex((currentIndex + direction + games.length) % games.length)
  }
  const selectRace = (raceIndex: number) => {
    setRemaining(12)
    setIndex(raceIndex)
  }

  return (
    <section className="live-board" aria-label="Rotating live leaderboard">
      <div className="live-board__topline">
        <div className="race-context">
          <span className="live-dot" aria-hidden="true" />
          <span>{typeLabel}</span>
          <span className="context-divider">/</span>
          <span>Race {currentIndex + 1} of {games.length}</span>
        </div>
        <div className="rotation-controls">
          <span className="rotation-status">{paused ? 'Rotation paused' : `Next race in ${remaining}s`}</span>
          <button className="icon-button" onClick={() => move(-1)} aria-label="Previous race"><ChevronLeft size={20} /></button>
          <button className="icon-button" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Resume automatic rotation' : 'Pause automatic rotation'}>
            {paused ? <Play size={18} /> : <Pause size={18} />}
          </button>
          <button className="icon-button" onClick={() => move(1)} aria-label="Next race"><ChevronRight size={20} /></button>
        </div>
      </div>

      <div className="live-heading" key={game.id}>
        <div>
          <p className="section-kicker">Current leaderboard</p>
          <h2>{game.title}</h2>
          <p>{game.description || typeLabel}</p>
        </div>
        <div className="race-facts">
          {game.racingTime && <span><Clock3 size={16} aria-hidden="true" />{game.racingTime}</span>}
          <span><UsersRound size={16} aria-hidden="true" />{results.length} drivers</span>
        </div>
      </div>

      <ResultsTable results={results} label={`${game.title} ${game.description}`} />

      <div className="race-pagination" aria-label="Select a race">
        {games.map((item, itemIndex) => (
          <button key={item.id} className={itemIndex === currentIndex ? 'active' : ''} onClick={() => selectRace(itemIndex)} aria-label={`Show ${item.title}`} aria-current={itemIndex === currentIndex ? 'true' : undefined} />
        ))}
      </div>
    </section>
  )
}
