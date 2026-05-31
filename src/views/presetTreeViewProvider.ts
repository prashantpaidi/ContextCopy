import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { PresetService, ResolvedPreset } from '../services/presetService';

export class PresetTreeItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly type: 'preset' | 'include' | 'exclude',
    public readonly preset?: ResolvedPreset,
    public readonly value?: string
  ) {
    super(label, collapsibleState);
  }
}

export class PresetTreeViewProvider implements vscode.TreeDataProvider<PresetTreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<PresetTreeItem | undefined | null | void> = new vscode.EventEmitter<PresetTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<PresetTreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

  constructor(private presetService: PresetService) {
    // Automatically refresh the sidebar tree view when settings change
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration('contextCopy')) {
        this.refresh();
      }
    });
  }

  public refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  public getTreeItem(element: PresetTreeItem): vscode.TreeItem {
    if (element.type === 'preset' && element.preset) {
      const isWorkspace = element.preset.scope === 'workspace';
      element.description = isWorkspace ? '(Workspace)' : '(Global)';
      element.contextValue = isWorkspace ? 'preset-workspace' : 'preset-global';
      element.iconPath = new vscode.ThemeIcon('library');
    } else if (element.type === 'include') {
      element.contextValue = 'preset-child-include';
      
      // Determine folder vs file icon dynamically for include paths
      let isDir = false;
      try {
        const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (root && element.value) {
          const absPath = path.resolve(root, element.value);
          isDir = fs.statSync(absPath).isDirectory();
        }
      } catch {}
      
      element.iconPath = isDir ? new vscode.ThemeIcon('folder') : new vscode.ThemeIcon('file');
    } else if (element.type === 'exclude') {
      element.contextValue = 'preset-child-exclude';
      element.iconPath = new vscode.ThemeIcon('exclude');
    }
    return element;
  }

  public async getChildren(element?: PresetTreeItem): Promise<PresetTreeItem[]> {
    if (!element) {
      // Get all configured workspace and global presets
      const presets = await this.presetService.getPresets();
      return presets.map(preset => {
        const hasChildren = preset.include.length > 0 || preset.exclude.length > 0;
        return new PresetTreeItem(
          preset.name,
          hasChildren ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None,
          'preset',
          preset
        );
      });
    }

    // Children: includes and excludes
    if (element.type === 'preset' && element.preset) {
      const preset = element.preset;
      const children: PresetTreeItem[] = [];

      for (const inc of preset.include) {
        children.push(new PresetTreeItem(
          inc,
          vscode.TreeItemCollapsibleState.None,
          'include',
          preset,
          inc
        ));
      }

      for (const exc of preset.exclude) {
        children.push(new PresetTreeItem(
          `❌ Excluded: ${exc}`,
          vscode.TreeItemCollapsibleState.None,
          'exclude',
          preset,
          exc
        ));
      }

      return children;
    }

    return [];
  }
}
