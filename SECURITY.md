# Security Policy

## Reporting a Vulnerability

If you discover a security issue in DocuVault, please avoid opening a public issue with exploit details. Instead, report it privately to the repository maintainer with:

- A clear description of the vulnerability
- Steps to reproduce
- Potential impact and suggested remediation (if available)

## Security Practices in This Repository

- Passwords are hashed with `bcryptjs` and bounded in length (`8–128` characters).
- JWT authentication protects all non-public endpoints; `JWT_SECRET` is required in production.
- File uploads enforce extension and MIME allow-lists, size limits, and sanitized filenames.
- Share tokens are generated with `crypto.randomBytes` and validated before database lookup.
- Avatar URLs accept only `http://` or `https://` schemes.
- Rate limiting and `helmet` headers are enabled across API routes.
