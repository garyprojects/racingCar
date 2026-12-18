import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react'

interface PasswordGateProps {
  onUnlock: (password: string) => Promise<boolean>
}

export function PasswordGate({ onUnlock }: PasswordGateProps) {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!password) {
      setError('Enter the manager password.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const unlocked = await onUnlock(password)
      if (!unlocked) {
        setError('Incorrect password. Please try again.')
        setPassword('')
      }
    } catch {
      setError('Access could not be verified in this browser. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="password-panel" aria-labelledby="password-heading">
      <span className="password-panel__icon"><LockKeyhole size={27} aria-hidden="true" /></span>
      <p className="section-kicker">Restricted area</p>
      <h2 id="password-heading">Manager access</h2>
      <p>Enter the administrator password to edit games, results, and workbook data.</p>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <label htmlFor="manager-password">Password</label>
        <div className="password-input">
          <input
            id="manager-password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => { setPassword(event.target.value); setError('') }}
            autoComplete="current-password"
            autoFocus
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'password-error' : 'password-help'}
          />
          <button type="button" className="icon-button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <span id="password-help" className="password-help"><ShieldCheck size={14} aria-hidden="true" />Access remains unlocked for this browser tab.</span>
        {error && <p id="password-error" className="password-error" role="alert">{error}</p>}
        <button className="button button-primary password-submit" type="submit" disabled={busy}><LockKeyhole size={17} />{busy ? 'Checking…' : 'Unlock manager'}</button>
      </form>
    </section>
  )
}
