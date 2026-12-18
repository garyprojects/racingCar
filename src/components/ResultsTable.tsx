import { Flag } from 'lucide-react'
import type { ResultRow } from '@/types/dashboard'

interface ResultsTableProps {
  results: ResultRow[]
  label: string
  compact?: boolean
}

export function ResultsTable({ results, label, compact = false }: ResultsTableProps) {
  if (!results.length) {
    return (
      <div className="empty-results" role="status">
        <Flag aria-hidden="true" size={22} />
        <div>
          <strong>Awaiting race results</strong>
          <span>This race is visible, but no result rows have been added yet.</span>
        </div>
      </div>
    )
  }

  return (
    <div className="table-scroll">
      <table className={`results-table${compact ? ' results-table--compact' : ''}`}>
        <caption className="sr-only">{label} results</caption>
        <thead>
          <tr>
            <th scope="col">Pos</th>
            <th scope="col">Driver</th>
            <th scope="col">School</th>
            <th scope="col" className="numeric">Laps</th>
            <th scope="col" className="numeric">Time</th>
          </tr>
        </thead>
        <tbody>
          {results.map((row, index) => (
            <tr key={row.id} className={index < 3 ? `podium podium-${index + 1}` : ''}>
              <td><span className="position">{String(index + 1).padStart(2, '0')}</span></td>
              <td className="driver-name">{row.driver || '—'}</td>
              <td className="school-name">{row.school || '—'}</td>
              <td className="numeric laps">{row.lap ?? '—'}</td>
              <td className="numeric time">{row.time || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
