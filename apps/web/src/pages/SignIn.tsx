import { useState, type FormEvent } from "react";
import { authClient } from "../lib/auth-client";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: authError } = await authClient.signIn.magicLink({
        email: email.trim(),
        callbackURL: `${window.location.origin}/dashboard`,
        newUserCallbackURL: `${window.location.origin}/dashboard`,
        errorCallbackURL: `${window.location.origin}/sign-in?error=1`,
      });
      if (authError) {
        throw new Error(authError.message || "Could not send magic link");
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send magic link");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel" style={{ maxWidth: 460 }}>
      <h1>Sign in</h1>
      {sent ? (
        <p className="muted">
          Check your inbox for a link from <strong>login@vu.je</strong>. Open it
          on this device to finish signing in to VueTrack.
        </p>
      ) : (
        <form className="stack" onSubmit={onSubmit}>
          <div className="form-row">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Sending…" : "Email magic link"}
          </button>
        </form>
      )}
    </section>
  );
}
