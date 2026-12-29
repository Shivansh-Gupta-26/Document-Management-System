# Contributing to DocuVault

Thanks for contributing to DocuVault!

## Development Setup

1. Install backend dependencies:
   ```bash
   cd backend && npm install
   ```
2. Install frontend dependencies:
   ```bash
   cd frontend && npm install
   ```
3. Copy `backend/.env.example` to `backend/.env` and configure required values.

## Testing & Verification

Before opening a pull request, make sure all checks pass:

```bash
# Backend unit and integration tests
cd backend && npm test

# Frontend unit tests and production build
cd frontend && npm test && npm run build
```

## Commit Style

Use concise Conventional Commit messages:

- `feat:` new functionality
- `fix:` bug or security fix
- `test:` unit or integration tests
- `ci:` workflow or automation updates
- `docs:` documentation updates
- `chore:` tooling, Docker, or maintenance
