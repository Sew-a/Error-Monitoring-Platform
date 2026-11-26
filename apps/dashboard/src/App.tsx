import { useEffect, useState } from "react";

type Health = { status: string };

function App() {
  const [apiStatus, setApiStatus] = useState("checking…");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json() as Promise<Health>)
      .then((data) => setApiStatus(data.status))
      .catch(() => setApiStatus("unreachable"));
  }, []);

  return (
    <main>
      <h1>Crashlens</h1>
      <p>API: {apiStatus}</p>
    </main>
  );
}

export default App;
