import { useCallback, useEffect, useState } from "react";
import { ApiError, errorMessage, onSignedOut, request } from "./api.ts";
import type { User } from "./api.ts";
import AuthScreen from "./AuthScreen.tsx";
import Workspace from "./Workspace.tsx";

function App() {
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState("");

  const loadUser = useCallback(() => {
    setError("");
    request<User>("/auth/me")
      .then(setUser)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) return setUser(null);
        setError(errorMessage(err));
      });
  }, []);

  useEffect(() => {
    onSignedOut(() => setUser(null));
    loadUser();
  }, [loadUser]);

  if (error) {
    return (
      <main className="narrow">
        <p className="error" role="alert">
          {error}
        </p>
        <button onClick={loadUser}>Try again</button>
      </main>
    );
  }

  if (user === undefined) return <p className="narrow muted">Loading…</p>;
  if (user === null) return <AuthScreen onSignedIn={setUser} />;

  return <Workspace user={user} onLoggedOut={() => setUser(null)} />;
}

export default App;
