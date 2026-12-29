# NOVA First — by Odd Co.

NOVA First is the first named NOVA experience. It is a responsive, mobile-first browser and AI-assistant project.

## Current status

The first commit provides:
- Responsive dark holographic home interface for portrait and landscape.
- Search/address input that opens a web destination in a separate browser tab.
- Quick-access links.
- An account entry point that clearly identifies authentication as not yet connected.
- An owner-account plan for **Odd Official**, to be enforced by a future server-side identity and entitlement system.

## Important implementation boundaries

This repository currently contains a frontend foundation, not a production browser engine or complete hosted service. A webpage cannot replace Safari's native browser engine or guarantee that every website can be embedded. External sites are opened in the browser.

Login, user registration, sessions, subscription billing, and owner privileges are not yet implemented. Do not treat a client-side label or local browser setting as proof of a subscription. Owner access must be granted and checked on a trusted backend.

## Planned architecture

- Frontend: static web app, hosted on a static hosting service.
- Backend: serverless API for authentication, entitlements, and AI request routing.
- Database: managed database for user identities and subscription state.
- AI: provider APIs called from the backend; provider secrets must never be placed in frontend code or committed to this repository.

## Development

Open `index.html` in a local web server or deploy the repository as a static site. No build step is currently required.

## Security

Never commit passwords, API keys, access tokens, or other secrets. The owner account should be provisioned through a secure backend process, not by hard-coding a password in this repository.
