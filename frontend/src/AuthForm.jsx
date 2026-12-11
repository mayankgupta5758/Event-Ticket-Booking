import { useState } from 'react';
import { api } from './api';

export default function AuthForm({ onSignedIn }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = mode === 'login' ? await api.login(form) : await api.register(form);
      onSignedIn(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 px-6 md:grid-cols-2">
      <div>
        <h1 className="font-display text-6xl font-extrabold leading-none">Stubs</h1>
        <p className="mt-4 max-w-sm text-lg text-ink/70">Find a show, pick how many seats you need, and keep every ticket in one place.</p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-xl bg-white p-6 shadow-sm">
        <h2 className="font-display text-2xl font-semibold">{mode === 'login' ? 'Log in' : 'Create an account'}</h2>

        {mode === 'register' && (
          <label className="block text-sm">Name
            <input className="field mt-1" value={form.name} onChange={update('name')} required />
          </label>
        )}
        <label className="block text-sm">Email
          <input className="field mt-1" type="email" value={form.email} onChange={update('email')} required />
        </label>
        <label className="block text-sm">Password
          <input className="field mt-1" type="password" minLength={6} value={form.password} onChange={update('password')} required />
        </label>

        {error && <p role="alert" className="text-sm text-flag">{error}</p>}

        <button className="btn w-full" disabled={busy}>{mode === 'login' ? 'Log in' : 'Sign up'}</button>
        <button type="button" className="text-sm underline" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create an account' : 'Already registered? Log in'}
        </button>
      </form>
    </div>
  );
}
