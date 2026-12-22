import { useState } from "react";
import { request } from "./client";
export function Login({
  reload,
  candidate = false,
  onBack,
}: {
  reload: () => void;
  candidate?: boolean;
  onBack?: () => void;
}) {
  const [register, setRegister] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main>
      <header>
        <strong>SwarScreen</strong>
        {onBack ? (
          <button onClick={onBack}>Back to jobs</button>
        ) : (
          <a href="#">Find jobs</a>
        )}
      </header>
      <section className="panel auth">
        <small>{candidate ? "Candidate portal" : "Recruiter workspace"}</small>
        <h1>
          {candidate
            ? register
              ? "Create your candidate account"
              : "Candidate sign in"
            : register
              ? "Create a recruiter account"
              : "Recruiter sign in"}
        </h1>
        <p>
          {candidate
            ? "Save a voice profile, apply and track your applications."
            : "Post jobs, share interviews and review applications."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            setBusy(true);
            setMessage("");
            try {
              await request({
                kind: candidate ? "candidate" : "recruiter",
                action: register ? "register" : "login",
                username: form.get("user"),
                password: form.get("password"),
              });
              reload();
            } catch (err) {
              const code = err instanceof Error ? err.message : "";
              setMessage(
                code === "409"
                  ? "Username already taken."
                  : code === "401"
                    ? "Incorrect username or password."
                    : code === "429"
                      ? "Too many attempts. Try again in ten minutes."
                      : "Could not sign in. Check your details or retry later.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Username
            <input
              required
              name="user"
              autoComplete="username"
              pattern={"[A-Za-z0-9_.\\-]{3,40}"}
              minLength={3}
              maxLength={40}
            />
          </label>
          <p>3–40 letters, numbers, dots, underscores or hyphens.</p>
          <label>
            Password
            <input
              required
              name="password"
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          <p>
            At least 12 characters. Save your login securely. Password reset is
            unavailable.
          </p>
          {message && <p role="alert">{message}</p>}
          <button disabled={busy} className="primary">
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
          <button
            disabled={busy}
            type="button"
            onClick={() => {
              setRegister(!register);
              setMessage("");
            }}
          >
            {register
              ? "Back to sign in"
              : candidate
                ? "Create candidate account"
                : "Create recruiter account"}
          </button>
        </form>
      </section>
    </main>
  );
}
