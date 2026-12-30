import { useEffect, useState } from "react";
import { errorMessage, request } from "./api.ts";
import type { Org, User } from "./api.ts";
import CreateForm from "./CreateForm.tsx";
import ProjectList from "./ProjectList.tsx";

type Props = { user: User; onLoggedOut: () => void };

function Workspace({ user, onLoggedOut }: Props) {
  const [orgs, setOrgs] = useState<Org[]>();
  const [selectedId, setSelectedId] = useState(() =>
    window.location.hash.slice(1),
  );
  const [error, setError] = useState("");
  const selected = orgs?.find((org) => org.id === selectedId) ?? orgs?.[0];

  useEffect(() => {
    request<Org[]>("/orgs")
      .then(setOrgs)
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const select = (id: string) => {
    window.history.replaceState(null, "", `#${id}`);
    setSelectedId(id);
  };

  const createOrg = async (form: FormData) => {
    const org = await request<Org>("/orgs", { name: form.get("name") });
    setOrgs((current) => [...(current ?? []), org]);
    select(org.id);
  };

  const logOut = async () => {
    try {
      await request("/auth/logout", undefined, "POST");
      window.history.replaceState(null, "", window.location.pathname);
      onLoggedOut();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <>
      <header>
        <span className="brand">Crashlens</span>
        <span>{user.name ?? user.email}</span>
        <button className="quiet" onClick={logOut}>
          Log out
        </button>
      </header>

      {error && (
        <p className="error banner" role="alert">
          {error}
        </p>
      )}
      {!orgs && !error && <p className="narrow muted">Loading…</p>}

      {orgs && orgs.length === 0 && (
        <main className="narrow">
          <h1>Create your organization</h1>
          <p>
            Projects and teammates belong to an organization. Use your team or
            company name.
          </p>
          <CreateForm
            label="Organization name"
            action="Create organization"
            onCreate={createOrg}
          />
        </main>
      )}

      {selected && (
        <div className="workspace">
          <nav aria-label="Organizations">
            <ul>
              {orgs?.map((org) => (
                <li key={org.id}>
                  <button
                    aria-current={org.id === selected.id ? "page" : undefined}
                    onClick={() => select(org.id)}
                  >
                    {org.name}
                  </button>
                </li>
              ))}
            </ul>
            <details>
              <summary>New organization</summary>
              <CreateForm
                label="Organization name"
                action="Create"
                onCreate={createOrg}
              />
            </details>
          </nav>
          <main>
            <ProjectList key={selected.id} org={selected} />
          </main>
        </div>
      )}
    </>
  );
}

export default Workspace;
