import * as XLSX from 'xlsx'
import type { DashboardData, Driver, Game, GameSource, ResultRow } from '@/types/dashboard'

let idCounter = 0
const makeId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${idCounter++}`
const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim())
const rows = (workbook: XLSX.WorkBook, name: string): unknown[][] => {
  const sheet = workbook.Sheets[name]
  if (!sheet) throw new Error(`Missing required sheet: ${name}`)
  return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null }) as unknown[][]
}

function raceClock(value: unknown): string {
  if (value instanceof Date) {
    return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const totalMinutes = Math.round(value * 24 * 60)
    return `${String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`
  }
  const raw = text(value)
  const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?/)
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : raw
}

function resultTime(value: unknown): string {
  if (value === null || value === undefined || value === 0) return ''
  if (value instanceof Date) {
    const minutes = value.getUTCHours() * 60 + value.getUTCMinutes()
    const seconds = value.getUTCSeconds() + value.getUTCMilliseconds() / 1000
    return `${String(minutes).padStart(2, '0')}:${seconds.toFixed(1).padStart(4, '0')}`
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const totalSeconds = value * 86400
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds - minutes * 60
    return `${String(minutes).padStart(2, '0')}:${seconds.toFixed(2).padStart(5, '0')}`
  }
  return text(value)
}

function lapNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : null
}

function driverLookup(drivers: Driver[]) {
  const lookup = new Map<string, Driver>()
  drivers.forEach((driver) => {
    ;[driver.name, driver.engName].filter(Boolean).forEach((name) => lookup.set(name.toLocaleLowerCase(), driver))
  })
  return lookup
}

function resultFromRow(row: unknown[], gameIndex: number, driverIndex: number, schoolIndex: number, lapIndex: number, timeIndex: number, lookup: Map<string, Driver>): ResultRow {
  const driver = text(row[driverIndex])
  const knownDriver = lookup.get(driver.toLocaleLowerCase())
  return {
    id: makeId('result'),
    game: text(row[gameIndex]),
    driver,
    school: knownDriver?.school || text(row[schoolIndex]),
    lap: lapNumber(row[lapIndex]),
    time: resultTime(row[timeIndex]),
  }
}

export function parseWorkbook(buffer: ArrayBuffer): DashboardData {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true })
  const required = ['metadata', 'drivers', 'First Round Result', 'Final Race Result', 'Qualify', 'Final']
  required.forEach((name) => rows(workbook, name))

  const games = rows(workbook, 'metadata').slice(1).filter((row) => text(row[0])).map((row): Game => ({
    id: makeId('game'),
    title: text(row[0]),
    description: text(row[1]),
    racingTime: raceClock(row[2]),
    show: row[3] === true || ['true', 'yes', '1', 'show'].includes(text(row[3]).toLowerCase()),
  }))

  const drivers = rows(workbook, 'drivers').slice(1).filter((row) => text(row[0]) || text(row[1])).map((row): Driver => ({
    id: makeId('driver'),
    name: text(row[0]),
    engName: text(row[1]),
    school: text(row[2]),
    qualify: text(row[3]),
    group: text(row[4]),
  }))
  const lookup = driverLookup(drivers)

  const firstRound = rows(workbook, 'First Round Result').slice(1)
    .filter((row) => text(row[1]))
    .map((row) => resultFromRow(row, -1, 1, 0, 2, 3, lookup))
  const finalRace = rows(workbook, 'Final Race Result').slice(1)
    .filter((row) => text(row[1]))
    .map((row) => resultFromRow(row, -1, 1, 0, 2, 3, lookup))
  const qualify = rows(workbook, 'Qualify').slice(1)
    .filter((row) => text(row[2]))
    .map((row) => resultFromRow(row, 0, 2, 1, 3, 4, lookup))
  const final = rows(workbook, 'Final').slice(1)
    .filter((row) => text(row[2]))
    .map((row) => resultFromRow(row, 0, 2, 1, 3, 4, lookup))

  if (!games.length) throw new Error('The metadata sheet does not contain any games.')

  return { games, drivers, firstRound, finalRace, qualify, final, updatedAt: new Date().toISOString() }
}

export function getGameSource(game: Game): GameSource {
  const title = game.title.trim().toLowerCase()
  if (title === 'final race') return { kind: 'finalRace' }
  if (title === 'first round result') return { kind: 'firstRound' }

  const qualify = game.description.match(/\bQ\s*0*(\d{1,2})\b/i)
  if (qualify) return { kind: 'qualify', key: `Q${String(Number(qualify[1])).padStart(2, '0')}` }
  const final = game.description.match(/\bGroup\s+([A-Z])\b/i)
  if (final) return { kind: 'final', key: final[1].toUpperCase() }

  const raceNumber = game.title.match(/Race\s+No\.?\s*(\d+)/i)
  if (raceNumber) {
    const number = Number(raceNumber[1])
    if (number >= 1 && number <= 9) return { kind: 'qualify', key: `Q${String(number).padStart(2, '0')}` }
    if (number >= 10 && number <= 35) return { kind: 'final', key: String.fromCharCode(65 + number - 10) }
  }
  return { kind: 'unknown' }
}

export function sourceValue(game: Game): string {
  const source = getGameSource(game)
  return source.kind === 'unknown' ? 'unknown' : source.kind === 'qualify' || source.kind === 'final' ? `${source.kind}:${source.key}` : source.kind
}

export function gameWithSource(game: Game, value: string): Game {
  if (value === 'finalRace') return { ...game, title: 'Final Race', description: 'Final Result' }
  if (value === 'firstRound') return { ...game, title: 'First Round Result', description: 'First Round Result' }
  const [kind, key] = value.split(':')
  if (kind === 'qualify') return { ...game, description: `Q${String(Number(key.slice(1)))} First Round` }
  if (kind === 'final') return { ...game, description: `Group ${key} - Final` }
  return game
}

export function getGameResults(data: DashboardData, game: Game): ResultRow[] {
  const source = getGameSource(game)
  let results: ResultRow[] = []
  if (source.kind === 'finalRace') results = data.finalRace
  if (source.kind === 'firstRound') results = data.firstRound
  if (source.kind === 'qualify') results = data.qualify.filter((row) => row.game.toUpperCase() === source.key)
  if (source.kind === 'final') results = data.final.filter((row) => row.game.toUpperCase() === source.key)
  return [...results].sort(compareResults)
}

function timeSeconds(value: string): number {
  if (!value) return Number.POSITIVE_INFINITY
  const parts = value.split(':')
  if (parts.length === 2) return Number(parts[0]) * 60 + Number(parts[1])
  return Number(value) || Number.POSITIVE_INFINITY
}

export function compareResults(a: ResultRow, b: ResultRow): number {
  const aLap = a.lap ?? -1
  const bLap = b.lap ?? -1
  if (aLap !== bLap) return bLap - aLap
  return timeSeconds(a.time) - timeSeconds(b.time)
}

export function updateGameResults(data: DashboardData, game: Game, nextRows: ResultRow[]): DashboardData {
  const source = getGameSource(game)
  if (source.kind === 'finalRace') return { ...data, finalRace: nextRows }
  if (source.kind === 'firstRound') return { ...data, firstRound: nextRows }
  if (source.kind === 'qualify') {
    return { ...data, qualify: [...data.qualify.filter((row) => row.game.toUpperCase() !== source.key), ...nextRows.map((row) => ({ ...row, game: source.key }))] }
  }
  if (source.kind === 'final') {
    return { ...data, final: [...data.final.filter((row) => row.game.toUpperCase() !== source.key), ...nextRows.map((row) => ({ ...row, game: source.key }))] }
  }
  return data
}

export function newResult(game: Game): ResultRow {
  const source = getGameSource(game)
  const key = source.kind === 'qualify' || source.kind === 'final' ? source.key : ''
  return { id: makeId('result'), game: key, driver: '', school: '', lap: null, time: '' }
}

export function newGame(games: Game[]): Game {
  const numbers = games.map((game) => Number(game.title.match(/Race\s+No\.?\s*(\d+)/i)?.[1] || 0))
  const number = Math.max(0, ...numbers) + 1
  const description = number <= 9 ? `Q${number} First Round` : `Group ${String.fromCharCode(65 + Math.min(number - 10, 25))} - Final`
  return { id: makeId('game'), title: `Race No.${number}`, description, racingTime: '', show: false }
}

export function exportWorkbook(data: DashboardData): Blob {
  const workbook = XLSX.utils.book_new()
  const addSheet = (name: string, header: unknown[], records: unknown[][]) => {
    const sheet = XLSX.utils.aoa_to_sheet([header, ...records])
    XLSX.utils.book_append_sheet(workbook, sheet, name)
  }
  addSheet('metadata', ['Youth College (International)', 'RC Racing Competition', 'RacingTime', 'Show'],
    data.games.map((game) => [game.title, game.description, game.racingTime, game.show]))
  addSheet('drivers', ['Name', 'Eng Name', 'School', 'Qualify', 'Group'],
    data.drivers.map((driver) => [driver.name, driver.engName, driver.school, driver.qualify, driver.group]))
  const summary = (records: ResultRow[]) => records.map((row) => [row.school, row.driver, row.lap, row.time])
  addSheet('First Round Result', ['School', 'Driver', 'Lap', 'Time'], summary(data.firstRound))
  addSheet('Final Race Result', ['School', 'Driver', 'Lap', 'Time'], summary(data.finalRace))
  addSheet('Qualify', ['Game', 'School', 'Driver', 'Lap', 'Time'],
    data.qualify.map((row) => [row.game, row.school, row.driver, row.lap, row.time]))
  addSheet('Final', ['Group', 'School', 'Driver', 'Lap', 'Time'],
    data.final.map((row) => [row.game, row.school, row.driver, row.lap, row.time]))
  const output = XLSX.write(workbook, { bookType: 'xlsx', type: 'array', compression: true }) as ArrayBuffer
  return new Blob([output], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

export function isDashboardData(value: unknown): value is DashboardData {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<DashboardData>
  return Boolean(Array.isArray(data.games) && Array.isArray(data.drivers) && Array.isArray(data.firstRound) && Array.isArray(data.finalRace) && Array.isArray(data.qualify) && Array.isArray(data.final))
}
