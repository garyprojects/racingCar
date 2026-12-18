export interface Game {
  id: string
  title: string
  description: string
  racingTime: string
  show: boolean
}

export interface Driver {
  id: string
  name: string
  engName: string
  school: string
  qualify: string
  group: string
}

export interface ResultRow {
  id: string
  game: string
  school: string
  driver: string
  lap: number | null
  time: string
}

export interface DashboardData {
  games: Game[]
  drivers: Driver[]
  firstRound: ResultRow[]
  finalRace: ResultRow[]
  qualify: ResultRow[]
  final: ResultRow[]
  updatedAt: string
}

export type GameSource =
  | { kind: 'finalRace' }
  | { kind: 'firstRound' }
  | { kind: 'qualify'; key: string }
  | { kind: 'final'; key: string }
  | { kind: 'unknown' }

export type View = 'live' | 'races' | 'manage'
