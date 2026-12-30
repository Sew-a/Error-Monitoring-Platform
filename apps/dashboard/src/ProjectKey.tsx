import { useState } from "react";

type Props = { value: string; project: string };

function ProjectKey({ value, project }: Props) {
  const [status, setStatus] = useState("Copy key");

  const copy = () => {
    navigator.clipboard
      .writeText(value)
      .then(() => setStatus("Copied"))
      .catch(() => setStatus("Select the key to copy it"));
  };

  return (
    <div className="key">
      <code>{value}</code>
      <button
        onClick={copy}
        onBlur={() => setStatus("Copy key")}
        aria-label={`${status} for ${project}`}
      >
        {status}
      </button>
    </div>
  );
}

export default ProjectKey;
