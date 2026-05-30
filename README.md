# ContextCopy VS Code Extension

**ContextCopy** is a VS Code extension designed to copy git changes (both uncommitted changes and specific commits) into the system clipboard. It formats the changes as either unified diffs or complete file contents enclosed in Markdown blocks, making it highly effective for providing code context to LLMs (Large Language Models) or team members.

## Features

- **Copy Uncommitted Changes**: Easily copy unstaged and staged changes in the workspace.
- **Copy Specific Commit**: Select from the list of recent commits to copy its changes.
- **Flexible Formats**:
  - **Copy Diff**: Standard unified git patch format.
  - **Copy File Contents**: Markdown document showing modified/created files wrapped in language-specific syntax highlighting blocks (e.g. ` ```typescript `).

## Architecture & Code Quality

The extension is designed with a service-oriented architecture:
- `GitService`: Interacts with git CLI commands safely and parses outputs.
- `FormatService`: Formats file structures, paths, and contents for the clipboard.
- `ClipboardService`: Interacts with the VS Code clipboard and handles user notifications.
- Separated commands (`copyUncommitted.ts`, `copyCommit.ts`) keep handlers clean and easy to read.
- Fast bundling using **esbuild**.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [pnpm](https://pnpm.io/)
- [Git](https://git-scm.com/)

### Installation

Clone/open this folder in VS Code, then install dependencies:

```bash
pnpm install
```

### Development

- Open this folder in VS Code.
- Press `F5` to open a new VS Code window with the extension loaded.
- Run commands from the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):
  - `ContextCopy: Copy Uncommitted Changes`
  - `ContextCopy: Copy Specific Commit`

### Running Tests

Run the integration and unit tests:

```bash
pnpm test
```

Tests use `@vscode/test-electron` which runs a sandbox VS Code instance and executes Mocha tests.
