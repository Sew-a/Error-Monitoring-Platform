import { useEffect, useState } from "react";
import { errorMessage, request } from "./api.ts";
import type { Org, Project } from "./api.ts";
import CreateForm from "./CreateForm.tsx";
import ProjectKey from "./ProjectKey.tsx";

const platformNames = { javascript: "JavaScript", react: "React" } as const;

function ProjectList({ org }: { org: Org }) {
  const [projects, setProjects] = useState<Project[]>();
  const [error, setError] = useState("");
  const path = `/orgs/${org.id}/projects`;
  const canCreate = org.role !== "member";

  useEffect(() => {
    let ignore = false;

    request<Project[]>(path)
      .then((data) => !ignore && setProjects(data))
      .catch((err) => !ignore && setError(errorMessage(err)));

    return () => {
      ignore = true;
    };
  }, [path]);

  const create = async (form: FormData) => {
    const project = await request<Project>(path, {
      name: form.get("name"),
      platform: form.get("platform"),
    });
    setProjects((current) => [...(current ?? []), project]);
  };

  return (
    <section>
      <h1>{org.name}</h1>
      <p className="muted">
        You are {org.role === "member" ? "a member" : `an ${org.role}`}.
      </p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!projects && !error && <p className="muted">Loading projects…</p>}

      {projects?.length === 0 && (
        <p>
          {canCreate
            ? "No projects yet. Create one for each app you want to watch, and you'll get its key."
            : "No projects yet. An owner or admin of this organization can create one."}
        </p>
      )}

      {projects && projects.length > 0 && (
        <ul className="projects">
          {projects.map((project) => (
            <li key={project.id}>
              <h2>{project.name}</h2>
              <span className="muted">{platformNames[project.platform]}</span>
              <ProjectKey value={project.publicKey} project={project.name} />
            </li>
          ))}
        </ul>
      )}

      {canCreate && projects && (
        <CreateForm
          label="Project name"
          action="Create project"
          onCreate={create}
        >
          <label>
            Platform
            <select name="platform" defaultValue="javascript">
              <option value="javascript">JavaScript</option>
              <option value="react">React</option>
            </select>
          </label>
        </CreateForm>
      )}
    </section>
  );
}

export default ProjectList;
