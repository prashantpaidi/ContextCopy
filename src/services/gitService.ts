import * as cp from 'child_process';
import * as path from 'path';
import * as fs from 'fs';
import * as vscode from 'vscode';

export interface GitChange {
    relativePath: string;
    absolutePath: string;
    status: 'modified' | 'added' | 'deleted' | 'untracked' | 'renamed' | 'unknown';
}

export interface CommitInfo {
    hash: string;
    author: string;
    date: string;
    subject: string;
}

export class GitService {
    /**
     * Executes a shell command in the specified working directory.
     */
    private execCommand(cmd: string, cwd: string): Promise<string> {
        return new Promise((resolve, reject) => {
            cp.exec(cmd, { cwd, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
                if (err) {
                    // Git commands returning exit code 1 for diffs is normal in some contexts,
                    // but usually Git returns 0. Let's capture stderr as well.
                    return reject(new Error(stderr.trim() || err.message));
                }
                resolve(stdout);
            });
        });
    }

    /**
     * Finds the closest Git repository root directory.
     * Walks up the directory tree from the active file, or uses workspace folders.
     */
    public async getGitRoot(activeEditor: vscode.TextEditor | undefined): Promise<string> {
        let startDir: string | undefined;

        if (activeEditor && activeEditor.document.uri.scheme === 'file') {
            startDir = path.dirname(activeEditor.document.uri.fsPath);
        } else if (vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0) {
            startDir = vscode.workspace.workspaceFolders[0].uri.fsPath;
        }

        if (!startDir) {
            throw new Error('No open file or workspace folder found.');
        }

        // Walk up to find the directory containing .git
        let currentDir = startDir;
        while (true) {
            const gitDir = path.join(currentDir, '.git');
            try {
                const stat = await fs.promises.stat(gitDir);
                if (stat.isDirectory()) {
                    return currentDir;
                }
            } catch {
                // .git not found or not a directory, continue walking up
            }

            const parentDir = path.dirname(currentDir);
            if (parentDir === currentDir) {
                // Reached file system root
                break;
            }
            currentDir = parentDir;
        }

        // Fallback: Run git rev-parse --show-toplevel in startDir
        try {
            const root = await this.execCommand('git rev-parse --show-toplevel', startDir);
            return root.trim();
        } catch {
            throw new Error('The workspace or active file is not inside a Git repository.');
        }
    }

    /**
     * Gets lists of uncommitted changes (unstaged, staged, untracked).
     */
    public async getUncommittedChanges(gitRoot: string): Promise<GitChange[]> {
        const output = await this.execCommand('git status --porcelain', gitRoot);
        if (!output.trim()) {
            return [];
        }

        const lines = output.split('\n');
        const changes: GitChange[] = [];

        for (const line of lines) {
            if (!line.trim()) {
                continue;
            }

            // git status --porcelain output:
            // XY PATH or XY PATH1 -> PATH2 (if renamed)
            // X indicates status of index, Y indicates status of work tree
            const statusIndex = line.substring(0, 1);
            const statusWorktree = line.substring(1, 2);
            let filePart = line.substring(3).trim();

            // Strip quotes if any (git porcelain might wrap paths in quotes if they contain special chars)
            if (filePart.startsWith('"') && filePart.endsWith('"')) {
                filePart = filePart.slice(1, -1);
            }

            let relativePath = filePart;
            let status: GitChange['status'] = 'unknown';

            // Check if it's a rename
            if (filePart.includes(' -> ')) {
                const parts = filePart.split(' -> ');
                relativePath = parts[1]; // Use target path
                status = 'renamed';
            } else {
                const code = (statusIndex + statusWorktree).trim();
                if (statusIndex === '?' || statusWorktree === '?') {
                    status = 'untracked';
                } else if (code.includes('M')) {
                    status = 'modified';
                } else if (code.includes('A')) {
                    status = 'added';
                } else if (code.includes('D')) {
                    status = 'deleted';
                }
            }

            changes.push({
                relativePath,
                absolutePath: path.resolve(gitRoot, relativePath),
                status
            });
        }

        return changes;
    }

    /**
     * Gets the full git diff of uncommitted changes (both staged and unstaged).
     */
    public async getUncommittedDiff(gitRoot: string): Promise<string> {
        // git diff HEAD gets both staged and unstaged changes
        try {
            // Check if there is at least one commit in the repo first
            await this.execCommand('git rev-parse --verify HEAD', gitRoot);
            return await this.execCommand('git diff HEAD', gitRoot);
        } catch {
            // If there are no commits yet (empty repo), run git diff against empty tree or just unstaged + staged
            try {
                // If it's a new repo, we can get cached files by diffing against empty tree
                // 4b825dc642cb6eb9a0ff3e48f65311b4a321438b is the SHA of empty tree
                return await this.execCommand('git diff 4b825dc642cb6eb9a0ff3e48f65311b4a321438b', gitRoot);
            } catch {
                // Fallback to simple git diff
                const unstaged = await this.execCommand('git diff', gitRoot);
                const staged = await this.execCommand('git diff --cached', gitRoot);
                return `${staged}\n${unstaged}`.trim();
            }
        }
    }

    /**
     * Gets a list of recent commits.
     */
    public async getRecentCommits(gitRoot: string, limit: number = 30): Promise<CommitInfo[]> {
        // Format: Hash||Author||Date||Subject
        const format = '%h||%an||%ar||%s';
        const output = await this.execCommand(`git log -n ${limit} --pretty=format:"${format}"`, gitRoot);
        if (!output.trim()) {
            return [];
        }

        return output.split('\n').map(line => {
            // Clean up surrounding quotes if shell wraps the format
            let cleanLine = line.trim();
            if (cleanLine.startsWith('"') && cleanLine.endsWith('"')) {
                cleanLine = cleanLine.slice(1, -1);
            }
            
            const [hash, author, date, subject] = cleanLine.split('||');
            return {
                hash: hash || '',
                author: author || '',
                date: date || '',
                subject: subject || ''
            };
        });
    }

    /**
     * Gets the full git diff/patch of a specific commit.
     */
    public async getCommitDiff(gitRoot: string, commitHash: string): Promise<string> {
        return await this.execCommand(`git show ${commitHash}`, gitRoot);
    }

    /**
     * Gets the list of files changed in a specific commit.
     */
    public async getCommitChanges(gitRoot: string, commitHash: string): Promise<GitChange[]> {
        const output = await this.execCommand(`git diff-tree --no-commit-id --name-status -r ${commitHash}`, gitRoot);
        if (!output.trim()) {
            return [];
        }

        const lines = output.split('\n');
        const changes: GitChange[] = [];

        for (const line of lines) {
            if (!line.trim()) {
                continue;
            }

            const parts = line.split(/\s+/);
            const statusCode = parts[0];
            let relativePath = parts[1];

            // If renamed, there might be 3 parts: R100 old_path new_path
            if (statusCode.startsWith('R') && parts[2]) {
                relativePath = parts[2];
            }

            let status: GitChange['status'] = 'unknown';
            if (statusCode.startsWith('M')) {
                status = 'modified';
            } else if (statusCode.startsWith('A')) {
                status = 'added';
            } else if (statusCode.startsWith('D')) {
                status = 'deleted';
            } else if (statusCode.startsWith('R')) {
                status = 'renamed';
            }

            changes.push({
                relativePath,
                absolutePath: path.resolve(gitRoot, relativePath),
                status
            });
        }

        return changes;
    }

    /**
     * Gets file contents at a specific commit.
     */
    public async getFileContentAtCommit(gitRoot: string, relativePath: string, commitHash: string): Promise<string> {
        // git show commitHash:relativePath
        // Note: Git uses forward slashes in repo paths even on Windows
        const gitPath = relativePath.replace(/\\/g, '/');
        return await this.execCommand(`git show ${commitHash}:${gitPath}`, gitRoot);
    }

    /**
     * Checks if a file exists in the filesystem.
     */
    public async fileExists(absolutePath: string): Promise<boolean> {
        try {
            await fs.promises.access(absolutePath, fs.constants.F_OK);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Reads a file from the workspace filesystem.
     */
    public async getWorkspaceFileContent(absolutePath: string): Promise<string> {
        return await fs.promises.readFile(absolutePath, 'utf8');
    }

    /**
     * Lists tracked and untracked non-ignored files in a path.
     */
    public async lsFiles(gitRoot: string, relativePath: string): Promise<string[]> {
        const gitPath = relativePath.replace(/\\/g, '/');
        const safePath = `"${gitPath.replace(/"/g, '\\"')}"`;
        const output = await this.execCommand(`git ls-files --cached --others --exclude-standard ${safePath}`, gitRoot);
        return output.split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0);
    }

    /**
     * Gets the git diff for a list of specific files/directories.
     */
    public async getDiffForFiles(gitRoot: string, filePaths: string[]): Promise<string> {
        if (filePaths.length === 0) {
            return '';
        }
        const safePaths = filePaths.map(p => `"${p.replace(/\\/g, '/').replace(/"/g, '\\"')}"`).join(' ');
        try {
            await this.execCommand('git rev-parse --verify HEAD', gitRoot);
            return await this.execCommand(`git diff HEAD -- ${safePaths}`, gitRoot);
        } catch {
            try {
                return await this.execCommand(`git diff 4b825dc642cb6eb9a0ff3e48f65311b4a321438b -- ${safePaths}`, gitRoot);
            } catch {
                return await this.execCommand(`git diff -- ${safePaths}`, gitRoot);
            }
        }
    }
}
