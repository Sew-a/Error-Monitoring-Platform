import { useState } from "react";
import type { FormEvent } from "react";
import { errorMessage, request } from "./api.ts";
import type { User } from "./api.ts";

type Props = { onSignedIn: (user: User) => void };

function AuthScreen({ onSignedIn }: Props) {
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();

    setBusy(true);
    setError("");

    try {
      const user = await request<User>(isNew ? "/auth/signup" : "/auth/login", {
        email: form.get("email"),
        password: form.get("password"),
        name: name || undefined,
      });
      onSignedIn(user);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <main className="narrow">
      <p className="brand">Crashlens</p>
      <h1>{isNew ? "Create your account" : "Log in"}</h1>
      <form onSubmit={submit}>
        {isNew && (
          <label>
            Name (optional)
            <input name="name" autoComplete="name" maxLength={100} />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={isNew ? "new-password" : "current-password"}
            minLength={isNew ? 8 : undefined}
            maxLength={128}
            required
          />
          {isNew && <span className="muted">At least 8 characters.</span>}
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy}>{isNew ? "Create account" : "Log in"}</button>
      </form>
      <button
        className="quiet"
        onClick={() => {
          setIsNew(!isNew);
          setError("");
        }}
      >
        {isNew ? "I already have an account" : "Create an account"}
      </button>
    </main>
  );
}

export default AuthScreen;
