# ContextCopy VS Code Extension

**ContextCopy** is a VS Code extension designed to copy git changes (both uncommitted changes and specific commits) into the system clipboard. It formats the changes as either unified diffs or complete file contents enclosed in Markdown blocks, making it highly effective for providing code context to LLMs (Large Language Models) or team members.

## Features

- **Copy Uncommitted Changes**: Easily copy unstaged and staged changes in the workspace.
- **Copy Specific Commit**: Select from the list of recent commits to copy its changes.
- **File & Folder Presets**: Save specific configurations of folders and files (e.g. frontend, backend) and copy their contents or diffs to the clipboard via a single click in the native sidebar.
  - **Git Compliance**: Presets respect `.gitignore` rules using native `git ls-files`.
  - **Safety Filters**: Auto-excludes files exceeding 1MB or containing binary signatures (image, archive, null-byte checks).
  - **Flexible Storage**: Presets can be stored globally (across all workspaces) or locally (saved in `.vscode/settings.json`).
- **Workspace Files Tree**:
  - **Cascading Selection**: Checking a folder in the sidebar automatically checks all its nested contents. Explicitly unchecking any child item adds it as an exclusion.
  - **Inline Copy Buttons**: Hover over any file or folder and click the inline copy button to copy its contents immediately.
  - **Regex & Glob Filters**: Click the filter button in the sidebar title bar to dynamically filter the tree using glob patterns or regular expressions (e.g. `src/views` or `/^src\/.*\.ts$/`).
- **Flexible Formats**:
  - **Copy Diff**: Standard unified git patch format.
  - **Copy File Contents**: Markdown document showing modified/created files wrapped in language-specific syntax highlighting blocks (e.g. ` ```typescript `).
  - **Copied File Summary**: Clipboard outputs prepend a clean summary list of all copied files at the top.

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

### Installation & Development

Clone/open this folder in VS Code, then install dependencies:

```bash
pnpm install
```

To run the extension in development mode:
- Press `F5` to open a new Extension Development Host window.
- Run commands from the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):
  - `ContextCopy: Copy Uncommitted Changes`
  - `ContextCopy: Copy Specific Commit`
  - `ContextCopy: Create Preset`
- Manage, filter, and run your presets/files from the **ContextCopy** sidebar in VS Code.

### Packaging & Local Installation

To build and package the extension into a local `.vsix` installer:

```bash
# 1. Compile the production bundle
pnpm run package

# 2. Package into a .vsix installer
npx @vscode/vsce package
```

To install the resulting `.vsix` file:
- **CLI**: Run `code --install-extension context-copy-0.0.1.vsix`
- **VS Code UI**: Open the Extensions sidebar (`Ctrl+Shift+X`), click the `...` menu at the top-right, choose **Install from VSIX...**, and select the generated file.

### Running Tests

Run the integration and unit tests:

```bash
pnpm test
```

Tests use `@vscode/test-electron` which runs a sandbox VS Code instance and executes Mocha tests.
