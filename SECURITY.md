# Security

Crashlens is in development and has no supported release yet. Fixes go to `main`.

## Reporting a vulnerability

Please do not put the details in a public issue. Use **Security → Report a vulnerability** on the
GitHub repository and include the steps to reproduce and what an attacker could do. If that button is
missing, open an issue that only asks for a private contact.

## Good to know

- A project key (`pk_…`) is public by design. It can only submit events, never read them.
- Before running Crashlens anywhere but your own machine, change `SESSION_SECRET` and the database
  password in `docker-compose.yml`.
