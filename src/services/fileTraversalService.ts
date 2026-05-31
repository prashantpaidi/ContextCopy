import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { GitService } from './gitService';
import { CopyPreset } from './presetService';

export interface ResolvedFile {
  relativePath: string;
  absolutePath: string;
}

export class FileTraversalService {
  constructor(private gitService: GitService) {}

  /**
   * Helper to convert a glob pattern or regular expression into a RegExp.
   */
  public patternToRegex(pattern: string): RegExp {
    let p = pattern.trim();

    // Check if it's a regular expression (e.g., /regex/flags)
    if (p.startsWith('/') && p.lastIndexOf('/') > 0) {
      const lastSlashIndex = p.lastIndexOf('/');
      const regexStr = p.slice(1, lastSlashIndex);
      const flags = p.slice(lastSlashIndex + 1);
      try {
        return new RegExp(regexStr, flags);
      } catch (err) {
        console.error(`Invalid regex pattern: ${pattern}`, err);
        // Fall back to treating it as glob
      }
    }

    // Otherwise, treat as gitignore-style glob
    let glob = p.replace(/\\/g, '/');
    if (glob.startsWith('/')) {
      glob = glob.substring(1);
    }

    // Escape regex characters except *, ?
    const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&');

    const regexStr = escaped
      .replace(/\*\*\//g, '__GLOBSTAR_SLASH__')
      .replace(/\*\*/g, '__GLOBSTAR__')
      .replace(/\*/g, '[^/]*')
      .replace(/\?/g, '[^/]')
      .replace(/__GLOBSTAR_SLASH__/g, '(?:.*/)?')
      .replace(/__GLOBSTAR__/g, '.*');

    if (glob.includes('/')) {
      return new RegExp(`^${regexStr}(?:/|$)`);
    } else {
      return new RegExp(`(?:^|/)${regexStr}(?:/|$)`);
    }
  }

  /**
   * Checks if a file is a binary file based on its extension and null-byte check.
   */
  public async isBinaryFile(absolutePath: string): Promise<boolean> {
    const binaryExtensions = new Set([
      '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf',
      '.zip', '.tar', '.gz', '.7z', '.rar',
      '.exe', '.dll', '.so', '.dylib', '.bin',
      '.mp3', '.mp4', '.wav', '.mov', '.avi',
      '.woff', '.woff2', '.eot', '.ttf',
      '.pyc', '.class', '.o', '.obj'
    ]);
    const ext = path.extname(absolutePath).toLowerCase();
    if (binaryExtensions.has(ext)) {
      return true;
    }

    try {
      const fd = await fs.promises.open(absolutePath, 'r');
      const buffer = Buffer.alloc(512);
      const { bytesRead } = await fd.read(buffer, 0, 512, 0);
      await fd.close();

      for (let i = 0; i < bytesRead; i++) {
        if (buffer[i] === 0) {
          return true;
        }
      }
    } catch {
      return true; // Treat as binary if unreadable
    }
    return false;
  }

  /**
   * Fallback recursive directory walking when not in a git repo.
   */
  private async walkDirectory(dirPath: string): Promise<string[]> {
    const results: string[] = [];
    const list = await fs.promises.readdir(dirPath, { withFileTypes: true });
    for (const file of list) {
      const res = path.resolve(dirPath, file.name);
      if (file.isDirectory()) {
        if (file.name === 'node_modules' || file.name === '.git') {
          continue;
        }
        results.push(...(await this.walkDirectory(res)));
      } else {
        results.push(res);
      }
    }
    return results;
  }

  /**
   * Lists all files in the workspace (using git-tracked/untracked files or fallback recursive walk).
   */
  public async getAllWorkspaceFiles(): Promise<string[]> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return [];
    }
    const workspaceRoot = workspaceFolders[0].uri.fsPath;

    // Get git root if available
    let gitRoot: string | undefined;
    try {
      gitRoot = await this.gitService.getGitRoot(undefined);
    } catch {
      gitRoot = undefined;
    }

    const allWorkspaceFiles: string[] = [];
    if (gitRoot) {
      try {
        const gitFiles = await this.gitService.lsFiles(gitRoot, '.');
        for (const file of gitFiles) {
          allWorkspaceFiles.push(path.resolve(gitRoot, file));
        }
      } catch {
        const files = await this.walkDirectory(workspaceRoot);
        allWorkspaceFiles.push(...files);
      }
    } else {
      const files = await this.walkDirectory(workspaceRoot);
      allWorkspaceFiles.push(...files);
    }
    return allWorkspaceFiles;
  }

  public async resolvePresetFiles(preset: CopyPreset): Promise<ResolvedFile[]> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      throw new Error('No open workspace folder found.');
    }
    const workspaceRoot = workspaceFolders[0].uri.fsPath;

    const allWorkspaceFiles = await this.getAllWorkspaceFiles();

    // Convert both include and exclude patterns to regexes
    const includeRegexes = preset.include.map(pattern => this.patternToRegex(pattern));
    const excludeRegexes = preset.exclude.map(pattern => this.patternToRegex(pattern));

    const resolvedFiles: ResolvedFile[] = [];

    for (const absolutePath of allWorkspaceFiles) {
      const relativePath = path.relative(workspaceRoot, absolutePath);
      const normRelativePath = relativePath.replace(/\\/g, '/');

      // 1. Must match at least one include pattern
      const isIncluded = includeRegexes.some(regex => regex.test(normRelativePath));
      if (!isIncluded) {
        continue;
      }

      // 2. Must NOT match any exclude patterns
      const isExcluded = excludeRegexes.some(regex => regex.test(normRelativePath));
      if (isExcluded) {
        continue;
      }

      // 3. Size cap check (1MB)
      try {
        const stat = await fs.promises.stat(absolutePath);
        if (stat.size > 1024 * 1024) {
          vscode.window.setStatusBarMessage(`ContextCopy: Skipped ${path.basename(absolutePath)} (>1MB)`, 3000);
          continue;
        }
      } catch {
        continue;
      }

      // 4. Binary check
      if (await this.isBinaryFile(absolutePath)) {
        continue;
      }

      resolvedFiles.push({
        relativePath,
        absolutePath
      });
    }

    return resolvedFiles;
  }
}
