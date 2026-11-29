import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { getSetupStatus, register } from '../services/authService'
import UiIcon from '../components/UiIcon'
import RoomRoofLogo from '../components/RoomRoofLogo'
import './Login.css'

export default function Login() {
  const { login } = useAuth()
  const [needsSetup, setNeedsSetup] = useState(false)
  const [checking, setChecking] = useState(true)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    let active = true
    getSetupStatus().then(result => {
      if (active) { setNeedsSetup(result.needsSetup); setError('') }
    }).catch(err => { if (active) setError(err.message) })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [retry])

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (needsSetup) {
        await register({ name, email, password })
        setNeedsSetup(false)
      }
      await login({ email, password })
    } catch (err) {
      setError(err.message)
    } finally { setBusy(false) }
  }

  return (
    <div className="emerald-login-wrapper">
      <div className="emerald-stage">
        {/* Right Frosted Card Interactive Form Area */}
        <main className="emerald-card-overlay" aria-label="33 Room Login">
          {/* Header shown only on mobile where background card is stacked */}
          <div className="emerald-mobile-card-header">
            <RoomRoofLogo variant="light" style={{ width: 56, height: 36 }} />
            <h1 className="emerald-mobile-title">
              <span className="gold-33">33</span> <span className="white-room">ROOM</span>
            </h1>
            <p className="emerald-mobile-subtitle">
              {needsSetup ? 'Admin Workspace Setup' : 'Admin Login'}
            </p>
          </div>

          {/* Active Interactive Form */}
          <form className="emerald-form" onSubmit={handleSubmit}>
            <fieldset className="emerald-fieldset" disabled={checking || busy}>
              {/* Full Name field if workspace needs first-time setup */}
              {needsSetup && (
                <div className="emerald-input-box">
                  <span className="emerald-input-icon">
                    <UiIcon name="user" />
                  </span>
                  <input
                    className="emerald-input-field"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Full Name"
                    value={name}
                    onChange={event => setName(event.target.value)}
                  />
                </div>
              )}

              {/* Username (Email or Phone number) */}
              <div className="emerald-input-box">
                <span className="emerald-input-icon">
                  <UiIcon name="circleUser" />
                </span>
                <input
                  className="emerald-input-field"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Username"
                  title="Email address or phone number"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                />
              </div>

              {/* Password */}
              <div className="emerald-input-box">
                <span className="emerald-input-icon">
                  <UiIcon name="lock" />
                </span>
                <input
                  className="emerald-input-field has-eye"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={needsSetup ? 8 : undefined}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  placeholder="Password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="emerald-eye-btn"
                  title={showPassword ? 'Hide password' : 'Show password'}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(prev => !prev)}
                  tabIndex={-1}
                >
                  <UiIcon name={showPassword ? 'eyeOff' : 'eye'} />
                </button>
              </div>

              {/* Gold Gradient Login Button */}
              <button
                className="emerald-submit-btn"
                type="submit"
                disabled={busy || checking}
              >
                {busy ? (
                  <span className="emerald-btn-spinner" aria-hidden="true" />
                ) : (
                  <>
                    <span>{needsSetup ? 'Create & Sign In' : 'Login'}</span>
                    <UiIcon name="arrow" />
                  </>
                )}
              </button>
            </fieldset>

            {/* OR Divider */}
            <div className="emerald-divider-row" aria-hidden="true">
              <span className="emerald-divider-line" />
              <span className="emerald-divider-text">OR</span>
              <span className="emerald-divider-line" />
            </div>

            {/* Secure Access Footer */}
            <div className="emerald-secure-footer">
              <UiIcon name="shieldCheck" />
              <span>Secure Access</span>
            </div>

            {/* Connection Error Alert */}
            {error && (
              <div className="emerald-error-box" role="alert">
                <span>
                  <strong>Error:</strong> {error}
                </span>
                <button
                  type="button"
                  className="emerald-retry-btn"
                  disabled={busy || checking}
                  onClick={() => {
                    setChecking(true)
                    setRetry(v => v + 1)
                  }}
                >
                  <UiIcon name="refresh" />
                  <span>Retry</span>
                </button>
              </div>
            )}
          </form>
        </main>
      </div>
    </div>
  )
}
