import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { FileTraversalService } from '../services/fileTraversalService';

export class FileTreeItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly type: 'file' | 'folder',
    public readonly relativePath: string,
    public readonly absolutePath: string,
    public checkboxState?: vscode.TreeItemCheckboxState
  ) {
    super(label, collapsibleState);
    
    this.contextValue = type;
    this.resourceUri = vscode.Uri.file(absolutePath);
    
    // Choose appropriate theme icon
    this.iconPath = type === 'folder' 
      ? new vscode.ThemeIcon('folder') 
      : new vscode.ThemeIcon('file');
  }
}

export class FileTreeProvider implements vscode.TreeDataProvider<FileTreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<FileTreeItem | undefined | null | void> = new vscode.EventEmitter<FileTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<FileTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

  // Track the selection status of workspace paths
  public readonly checkedPaths: Map<string, vscode.TreeItemCheckboxState> = new Map();

  private matchedFiles: Set<string> | null = null;
  public includeFilters: string[] = [];
  public excludeFilters: string[] = [];

  constructor(private readonly fileTraversalService: FileTraversalService) {}

  public refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  /**
   * Clears the current checkbox selection.
   */
  public clearSelection(): void {
    this.checkedPaths.clear();
    this.refresh();
  }

  /**
   * Returns all workspace-relative paths that are checked.
   */
  public getSelectedPaths(): string[] {
    const selected: string[] = [];
    for (const [p, state] of this.checkedPaths.entries()) {
      if (state === vscode.TreeItemCheckboxState.Checked) {
        selected.push(p);
      }
    }
    return selected;
  }

  /**
   * Returns a list of parent-level include paths and nested exclude overrides based on checkbox state.
   */
  public getSelection(): { include: string[]; exclude: string[] } {
    const include: string[] = [];
    const exclude: string[] = [];

    for (const [p, state] of this.checkedPaths.entries()) {
      if (state === vscode.TreeItemCheckboxState.Checked) {
        if (!this.isParentChecked(p)) {
          include.push(p);
        }
      } else if (state === vscode.TreeItemCheckboxState.Unchecked) {
        if (this.isParentChecked(p)) {
          exclude.push(p);
        }
      }
    }
    return { include, exclude };
  }

  private isParentChecked(relativePath: string): boolean {
    let parentPath = relativePath;
    while (true) {
      const lastSlash = parentPath.lastIndexOf('/');
      if (lastSlash === -1) {
        break;
      }
      parentPath = parentPath.substring(0, lastSlash);
      const parentState = this.checkedPaths.get(parentPath);
      if (parentState === vscode.TreeItemCheckboxState.Checked) {
        return true;
      }
    }
    return false;
  }

  /**
   * Computes the effective checkbox state of a relative path by walking up parents if not overridden.
   */
  public getEffectiveCheckboxState(relativePath: string): vscode.TreeItemCheckboxState {
    const cachedState = this.checkedPaths.get(relativePath);
    if (cachedState !== undefined) {
      return cachedState;
    }

    let parentPath = relativePath;
    while (true) {
      const lastSlash = parentPath.lastIndexOf('/');
      if (lastSlash === -1) {
        break;
      }
      parentPath = parentPath.substring(0, lastSlash);
      const parentState = this.checkedPaths.get(parentPath);
      if (parentState !== undefined) {
        return parentState;
      }
    }

    return vscode.TreeItemCheckboxState.Unchecked;
  }

  private clearChildOverrides(parentPath: string, parentState: vscode.TreeItemCheckboxState): void {
    const prefix = parentPath + '/';
    for (const [p, state] of this.checkedPaths.entries()) {
      if (p.startsWith(prefix) && state === parentState) {
        this.checkedPaths.delete(p);
      }
    }
  }

  /**
   * Updates state when checkboxes are changed in the TreeView.
   */
  public handleCheckboxChange(items: ReadonlyArray<[FileTreeItem, vscode.TreeItemCheckboxState]>): void {
    for (const [item, state] of items) {
      this.checkedPaths.set(item.relativePath, state);
      item.checkboxState = state;
      this.clearChildOverrides(item.relativePath, state);
    }
    this.refresh();
  }

  /**
   * Fetches active include/exclude patterns and computes the matched files cache.
   */
  public async updateFilters(): Promise<void> {
    const config = vscode.workspace.getConfiguration('contextCopy.fileTree');
    this.includeFilters = config.get<string[]>('include') || [];
    this.excludeFilters = config.get<string[]>('exclude') || [];

    if (this.includeFilters.length === 0 && this.excludeFilters.length === 0) {
      this.matchedFiles = null;
      return;
    }

    try {
      const allFiles = await this.fileTraversalService.getAllWorkspaceFiles();
      const matched = new Set<string>();

      const includeRegexes = this.includeFilters.map(p => this.fileTraversalService.patternToRegex(p));
      const excludeRegexes = this.excludeFilters.map(p => this.fileTraversalService.patternToRegex(p));

      const workspaceFolders = vscode.workspace.workspaceFolders;
      if (!workspaceFolders || workspaceFolders.length === 0) {
        this.matchedFiles = null;
        return;
      }
      const workspaceRoot = workspaceFolders[0].uri.fsPath;

      for (const absPath of allFiles) {
        const relPath = path.relative(workspaceRoot, absPath).replace(/\\/g, '/');

        // 1. If include patterns exist, must match at least one
        if (includeRegexes.length > 0) {
          const isIncluded = includeRegexes.some(regex => regex.test(relPath));
          if (!isIncluded) {
            continue;
          }
        }

        // 2. Must not match any exclude patterns
        if (excludeRegexes.length > 0) {
          const isExcluded = excludeRegexes.some(regex => regex.test(relPath));
          if (isExcluded) {
            continue;
          }
        }

        matched.add(relPath);
      }

      this.matchedFiles = matched;
    } catch (err) {
      console.error('ContextCopy: Failed to update filters in file tree', err);
      this.matchedFiles = null;
    }
  }

  private hasMatchedChildren(folderRelativePath: string): boolean {
    if (!this.matchedFiles) {
      return true;
    }
    const prefix = folderRelativePath + '/';
    for (const file of this.matchedFiles) {
      if (file.startsWith(prefix)) {
        return true;
      }
    }
    return false;
  }

  public getTreeItem(element: FileTreeItem): vscode.TreeItem {
    return element;
  }

  public async getChildren(element?: FileTreeItem): Promise<FileTreeItem[]> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return [];
    }

    const workspaceRoot = workspaceFolders[0].uri.fsPath;
    const searchPath = element ? element.absolutePath : workspaceRoot;

    try {
      const dirents = await fs.promises.readdir(searchPath, { withFileTypes: true });
      const items: FileTreeItem[] = [];

      for (const dirent of dirents) {
        // Skip common heavy directories and git internals
        if (
          dirent.name === 'node_modules' || 
          dirent.name === '.git' || 
          dirent.name === 'dist' || 
          dirent.name === 'out' || 
          dirent.name === '.vscode-test'
        ) {
          continue;
        }

        const absolutePath = path.join(searchPath, dirent.name);
        const relativePath = path.relative(workspaceRoot, absolutePath).replace(/\\/g, '/');
        
        const type = dirent.isDirectory() ? 'folder' : 'file';

        // Apply filters
        if (this.matchedFiles) {
          if (type === 'file') {
            if (!this.matchedFiles.has(relativePath)) {
              continue;
            }
          } else {
            if (!this.hasMatchedChildren(relativePath)) {
              continue;
            }
          }
        }

        const collapsibleState = type === 'folder' 
          ? vscode.TreeItemCollapsibleState.Collapsed 
          : vscode.TreeItemCollapsibleState.None;

        const checkboxState = this.getEffectiveCheckboxState(relativePath);

        items.push(new FileTreeItem(
          dirent.name,
          collapsibleState,
          type,
          relativePath,
          absolutePath,
          checkboxState
        ));
      }

      // Sort: folders first, then files alphabetically
      return items.sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'folder' ? -1 : 1;
        }
        return a.label.localeCompare(b.label);
      });
    } catch (err: any) {
      console.error('ContextCopy: FileTreeProvider failed to read directory', searchPath, err);
      return [];
    }
  }
}
