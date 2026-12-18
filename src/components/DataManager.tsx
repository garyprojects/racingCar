import { useRef, useState } from 'react'
import { Database, Download, Eye, EyeOff, FileSpreadsheet, LockKeyhole, Plus, RotateCcw, Trash2, Upload } from 'lucide-react'
import type { DashboardData, ResultRow } from '@/types/dashboard'
import { gameWithSource, getGameResults, getGameSource, newGame, newResult, sourceValue, updateGameResults } from '@/lib/workbook'

interface DataManagerProps {
  data: DashboardData
  source: 'bundled' | 'local'
  origin: 'github' | 'bundled'
  fileName: string
  busy: boolean
  onChange: (data: DashboardData) => void
  onUpload: (file: File) => void
  onExport: () => void
  onReset: () => void
  onLock: () => void
  onConfirm: (title: string, description: string, action: () => void, confirmLabel?: string) => void
}

const qualifyOptions = Array.from({ length: 18 }, (_, index) => `Q${String(index + 1).padStart(2, '0')}`)
const finalOptions = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index))

export function DataManager({ data, source, origin, fileName, busy, onChange, onUpload, onExport, onReset, onLock, onConfirm }: DataManagerProps) {
  const [tab, setTab] = useState<'games' | 'results'>('games')
  const [selectedGameId, setSelectedGameId] = useState(data.games[0]?.id ?? '')
  const fileInput = useRef<HTMLInputElement>(null)
  const selectedGame = data.games.find((game) => game.id === selectedGameId) ?? data.games[0]
  const results = selectedGame ? getGameResults(data, selectedGame) : []

  const updateGame = (id: string, patch: Partial<(typeof data.games)[number]>) => {
    onChange({ ...data, games: data.games.map((game) => game.id === id ? { ...game, ...patch } : game) })
  }

  const updateResults = (nextRows: ResultRow[]) => {
    if (selectedGame) onChange(updateGameResults(data, selectedGame, nextRows))
  }

  const updateResult = (id: string, patch: Partial<ResultRow>) => {
    updateResults(results.map((row) => row.id === id ? { ...row, ...patch } : row))
  }

  const resolveDriver = (row: ResultRow, driverName: string) => {
    const driver = data.drivers.find((item) => [item.name, item.engName].some((name) => name.toLocaleLowerCase() === driverName.trim().toLocaleLowerCase()))
    updateResult(row.id, { driver: driverName, school: driver?.school ?? row.school })
  }

  const receiveFile = (file?: File) => {
    if (file) onUpload(file)
    if (fileInput.current) fileInput.current.value = ''
  }

  return (
    <section className="manager" aria-labelledby="manager-heading">
      <div className="manager-heading">
        <div>
          <p className="section-kicker">Local race control</p>
          <h2 id="manager-heading">Manage dashboard data</h2>
          <p>Edit games and results, then export the workbook to publish the same data for every visitor.</p>
        </div>
        <div className="manager-heading__actions">
          <span className={`storage-badge storage-badge--${source}`}><Database size={15} aria-hidden="true" />{source === 'local' ? 'Saved in this browser' : origin === 'github' ? 'GitHub workbook' : 'Bundled workbook'}</span>
          <button className="button button-quiet manager-lock" onClick={onLock}><LockKeyhole size={16} />Lock manager</button>
        </div>
      </div>

      <div className="workbook-panel">
        <div
          className="upload-zone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => { event.preventDefault(); receiveFile(event.dataTransfer.files[0]) }}
        >
          <span className="upload-zone__icon"><FileSpreadsheet size={25} aria-hidden="true" /></span>
          <div><strong>{fileName}</strong><span>Drop a compatible .xlsx workbook here, or choose a file.</span></div>
          <button className="button button-secondary" onClick={() => fileInput.current?.click()} disabled={busy}><Upload size={17} />{busy ? 'Reading…' : 'Upload Excel'}</button>
          <input ref={fileInput} className="sr-only" type="file" accept=".xlsx" onChange={(event) => receiveFile(event.target.files?.[0])} aria-label="Upload Excel workbook" />
        </div>
        <div className="workbook-actions">
          <p><strong>Publish updates:</strong> export <code>data.xlsx</code>, replace the copy in <code>public/</code>, then commit and push.</p>
          <div>
            <button className="button button-primary" onClick={onExport}><Download size={17} />Export Excel</button>
            <button className="button button-quiet" onClick={() => onConfirm('Reset to original data?', 'This removes all edits and uploaded data saved in this browser. The latest GitHub workbook, or the bundled fallback, will be reloaded.', onReset, 'Reset data')}><RotateCcw size={16} />Reset</button>
          </div>
        </div>
      </div>

      <div className="manager-tabs" role="tablist" aria-label="Data editor">
        <button role="tab" aria-selected={tab === 'games'} className={tab === 'games' ? 'active' : ''} onClick={() => setTab('games')}>Games & visibility <span>{data.games.length}</span></button>
        <button role="tab" aria-selected={tab === 'results'} className={tab === 'results' ? 'active' : ''} onClick={() => setTab('results')}>Race results <span>{data.finalRace.length + data.firstRound.length + data.qualify.length + data.final.length}</span></button>
      </div>

      {tab === 'games' && (
        <div className="editor-section" role="tabpanel">
          <div className="editor-toolbar">
            <div><h3>Game metadata</h3><p>Only games with Show switched on appear on the public dashboard.</p></div>
            <button className="button button-primary" onClick={() => onChange({ ...data, games: [...data.games, newGame(data.games)] })}><Plus size={17} />Add game</button>
          </div>
          <div className="table-scroll editor-scroll">
            <table className="editor-table games-editor">
              <thead><tr><th>Show</th><th>Race title</th><th>Description</th><th>Start time</th><th>Result source</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.games.map((game) => (
                  <tr key={game.id} className={game.show ? '' : 'row-hidden'}>
                    <td>
                      <label className="visibility-toggle" title={game.show ? 'Visible on dashboard' : 'Hidden from dashboard'}>
                        <input type="checkbox" checked={game.show} onChange={(event) => updateGame(game.id, { show: event.target.checked })} aria-label={`Show ${game.title}`} />
                        <span>{game.show ? <Eye size={16} /> : <EyeOff size={16} />}{game.show ? 'Shown' : 'Hidden'}</span>
                      </label>
                    </td>
                    <td><input value={game.title} onChange={(event) => updateGame(game.id, { title: event.target.value })} aria-label="Race title" /></td>
                    <td><input value={game.description} onChange={(event) => updateGame(game.id, { description: event.target.value })} aria-label="Race description" /></td>
                    <td><input type="time" value={game.racingTime} onChange={(event) => updateGame(game.id, { racingTime: event.target.value })} aria-label={`${game.title} start time`} /></td>
                    <td>
                      <select value={sourceValue(game)} onChange={(event) => onChange({ ...data, games: data.games.map((item) => item.id === game.id ? gameWithSource(item, event.target.value) : item) })} aria-label={`${game.title} result source`}>
                        {sourceValue(game) === 'unknown' && <option value="unknown">No linked results</option>}
                        <option value="finalRace">Final Race sheet</option>
                        <option value="firstRound">First Round Result sheet</option>
                        <optgroup label="Qualifying sheet">{qualifyOptions.map((key) => <option key={key} value={`qualify:${key}`}>{key}</option>)}</optgroup>
                        <optgroup label="Final sheet">{finalOptions.map((key) => <option key={key} value={`final:${key}`}>Group {key}</option>)}</optgroup>
                      </select>
                    </td>
                    <td><button className="icon-button icon-button--danger" onClick={() => onConfirm(`Delete ${game.title}?`, 'The metadata row will be removed. Existing result rows remain in their source sheet.', () => onChange({ ...data, games: data.games.filter((item) => item.id !== game.id) }))} aria-label={`Delete ${game.title}`}><Trash2 size={17} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'results' && selectedGame && (
        <div className="editor-section" role="tabpanel">
          <div className="editor-toolbar results-toolbar">
            <div><h3>Result rows</h3><p>Driver schools are filled automatically when a name matches the drivers sheet.</p></div>
            <label className="game-selector">Game<select value={selectedGame.id} onChange={(event) => setSelectedGameId(event.target.value)}>{data.games.map((game) => <option key={game.id} value={game.id}>{game.title} — {game.description}</option>)}</select></label>
          </div>
          {getGameSource(selectedGame).kind === 'unknown' ? (
            <div className="source-warning">Link this game to a result source in Games & visibility before editing its rows.</div>
          ) : (
            <>
              <div className="table-scroll editor-scroll">
                <table className="editor-table results-editor">
                  <thead><tr><th>Driver</th><th>School</th><th>Laps</th><th>Time</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {results.map((row) => (
                      <tr key={row.id}>
                        <td><input list="driver-names" value={row.driver} onChange={(event) => resolveDriver(row, event.target.value)} aria-label="Driver name" placeholder="Driver name" /></td>
                        <td><input value={row.school} onChange={(event) => updateResult(row.id, { school: event.target.value })} aria-label="School" placeholder="School" /></td>
                        <td><input className="lap-input" type="number" min="0" step="1" value={row.lap ?? ''} onChange={(event) => updateResult(row.id, { lap: event.target.value === '' ? null : Math.max(0, Number(event.target.value)) })} aria-label="Completed laps" placeholder="0" /></td>
                        <td><input className="time-input" value={row.time} onChange={(event) => updateResult(row.id, { time: event.target.value })} aria-label="Race time" placeholder="02:03.1" /></td>
                        <td><button className="icon-button icon-button--danger" onClick={() => onConfirm(`Delete ${row.driver || 'this result'}?`, 'The selected result row will be removed from this browser copy.', () => updateResults(results.filter((item) => item.id !== row.id)))} aria-label={`Delete result for ${row.driver || 'unnamed driver'}`}><Trash2 size={17} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <datalist id="driver-names">{data.drivers.flatMap((driver) => [driver.name, driver.engName]).filter(Boolean).map((name) => <option key={name} value={name} />)}</datalist>
              </div>
              {!results.length && <p className="editor-empty">No result rows yet. Add the first finisher below.</p>}
              <button className="button button-secondary add-result" onClick={() => updateResults([...results, newResult(selectedGame)])}><Plus size={17} />Add result row</button>
            </>
          )}
        </div>
      )}

      <div className="local-note"><Database size={16} aria-hidden="true" /><p>Changes save automatically in this browser. Other devices and visitors will not see them until you export and commit the updated workbook.</p></div>
    </section>
  )
}
