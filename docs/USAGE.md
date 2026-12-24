# Aminosoft BenchPilot — User Guide

Aminosoft BenchPilot is a standalone, offline-first desktop workspace backed by a local SQLite database. All data—including projects, credentials, sequential prompts, security settings, and your selected UI theme—is stored locally on your machine with no external server required.

## Core Workflows

### 1. Projects, Client Info & Handoff Ownership
- **Projects**: Create and manage projects with `Active`, `Paused`, or `Archived` status, search by name, description, client, or owner, and use **Duplicate Setup** to clone a project along with its AI Tool Matrix.
- **Optional Client Info**: Record **Client Name**, **Contact (Email / Phone)**, and **Client Notes** when creating or editing a project.
- **Client Handoff Ownership**: Track who currently holds the **Domain**, **Hosting**, and **Repository** (`Agency/Self`, `Client`, `Shared`, or custom label) so handoffs are always clear.
- **Workspace Overview & Sequential Prompts**: View carried-over overview notes and manage sequential prompts directly inside any project—add, edit, reorder, copy (with visual **Copied** confirmation), mark **Proceeded**, and delete (with confirmation).

### 2. AI Tool Matrix & Renewal Dates
- **AI Tool Matrix**: Open any project to map each workflow role (`Design`, `Development`, `Code Review`, etc.) to an AI tool, account label, and optional **Renewal Date**.
- **One-Click Copy**: Click **Copy** on any row or **Copy Matrix** to copy the full matrix to your clipboard.
- **Upcoming Renewals**: Any AI Tool Matrix or Password Vault entry with a renewal date due within 45 days (or overdue) is automatically surfaced in the **Upcoming & Overdue Renewals** banner at the top of Projects—without cluttering your To-Do List.

### 3. Password Vault & Password Generator
- **Global Credentials**: Store shared hosting servers, email services, API keys, and common accounts used across multiple projects.
- **Project-Scoped Credentials**: Store credentials tied to a specific project, including environment-based test users (`Dev`, `Sandbox`, `Staging`, `Live`, etc.) and optional renewal dates.
- **Masked Secrets & One-Click Copy**: Passwords, tokens, and API keys are masked by default (`••••••••••••`). Use the eye icon to reveal/hide or click **Copy** for one-click clipboard copy.
- **Password Generator**: Open **Password Generator** from the left sidebar, the Vault header, or directly inside credential forms to generate strong passwords with customizable length and character sets.

### 4. To-Do List & Account Presets
- **To-Do List**: Track **Global** or **Project** tasks with `Low`, `Medium`, or `High` priority, filter by scope, or manage tasks inside a project's detail view.
- **Account Presets**: Maintain reusable account labels (`Personal`, `Office`, `Sample`, `Team`, `Client`, plus custom presets) for quick selection in AI Tool Matrix forms.

### 5. Next Ideas & Rich Promotion
- Capture future project ideas with a title, summary, and tags, then click **Edit** to add extra details, prompt-design notes, references, and step-by-step **Sequential Prompts** (with Copy, Proceeded toggle, reorder, and confirmed delete).
- Click **Promote to Project** to convert an idea into an active project while carrying over all details, prompt-design notes, references, and sequential prompts.

### 6. Settings, Security & Backups
- **Encrypted Export / Import**: Enable AES-256-GCM backup encryption, review or customize your auto-generated key before clicking **Save & Lock Key**, and keep a safe copy (the key is required to decrypt/import encrypted backups).
- **App Login Lock & TOTP 2FA**: Optionally require a startup login password, a 6-digit Authenticator (TOTP) code via QR setup, or both together. Turning off backup encryption requires verification when App Lock or 2FA is active.
- **Safe Exports**: Password Vault secrets are excluded from JSON exports by default unless you explicitly check **Include Password Vault secrets in exported backup** in Settings.

## Keyboard Shortcuts & Tips
- **F11**: Toggle fullscreen mode (`View → Toggle Full Screen`). Press **F11** again anytime to exit.
- **Theme Persistence**: Switch between Light and Dark mode at the bottom of the left sidebar; your choice is persisted in SQLite.
- **Database Location**: Displayed at the bottom of the sidebar (`~/.benchpilot/data.db` on Linux, `%APPDATA%\BenchPilot\data.db` on Windows).
