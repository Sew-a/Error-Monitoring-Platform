import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { errorMessage } from "./api.ts";

type Props = {
  label: string;
  action: string;
  onCreate: (form: FormData) => Promise<void>;
  children?: ReactNode;
};

function CreateForm({ label, action, onCreate, children }: Props) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const element = event.currentTarget;

    setBusy(true);
    setError("");

    try {
      await onCreate(new FormData(element));
      element.reset();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="create" onSubmit={submit}>
      <label>
        {label}
        <input
          name="name"
          maxLength={100}
          pattern=".*\S.*"
          title="Enter a name, not only spaces."
          autoComplete="off"
          required
        />
      </label>
      {children}
      <button disabled={busy}>{action}</button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export default CreateForm;
