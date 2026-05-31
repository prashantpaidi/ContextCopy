import * as vscode from 'vscode';

export interface CopyPreset {
  name: string;        // Unique identifier for the preset
  include: string[];   // Workspace-relative paths to files or directories
  exclude: string[];   // Workspace-relative paths or glob patterns to omit
  format?: 'markdown' | 'diff'; // Default format to use for this preset
}

export interface ResolvedPreset extends CopyPreset {
  scope: 'workspace' | 'global';
}

export class PresetService {
  constructor(_context?: vscode.ExtensionContext) {}

  /**
   * Reads both global and workspace settings, merges them,
   * where workspace presets override global presets if they share the same name.
   */
  public async getPresets(): Promise<ResolvedPreset[]> {
    const config = vscode.workspace.getConfiguration('contextCopy');
    
    // Inspect to retrieve specific values for each scope
    const globalInspect = config.inspect<CopyPreset[]>('globalPresets');
    const workspaceInspect = config.inspect<CopyPreset[]>('workspacePresets');

    const globalPresets = globalInspect?.globalValue || [];
    const workspacePresets = workspaceInspect?.workspaceValue || [];

    const mergedPresets: Map<string, ResolvedPreset> = new Map();

    // Global presets loaded first
    for (const preset of globalPresets) {
      mergedPresets.set(preset.name, {
        ...preset,
        scope: 'global'
      });
    }

    // Workspace presets override global presets with same name
    for (const preset of workspacePresets) {
      mergedPresets.set(preset.name, {
        ...preset,
        scope: 'workspace'
      });
    }

    return Array.from(mergedPresets.values());
  }

  /**
   * Persists the preset to the chosen scope.
   */
  public async savePreset(preset: CopyPreset, target: 'global' | 'workspace'): Promise<void> {
    const config = vscode.workspace.getConfiguration('contextCopy');
    const targetKey = target === 'workspace' ? 'workspacePresets' : 'globalPresets';
    const targetInspect = config.inspect<CopyPreset[]>(targetKey);

    let currentPresets: CopyPreset[] = [];
    if (target === 'workspace') {
      currentPresets = targetInspect?.workspaceValue || [];
    } else {
      currentPresets = targetInspect?.globalValue || [];
    }

    // Filter out existing preset with the same name
    const filteredPresets = currentPresets.filter(p => p.name !== preset.name);
    filteredPresets.push(preset);

    const configTarget = target === 'workspace' 
      ? vscode.ConfigurationTarget.Workspace 
      : vscode.ConfigurationTarget.Global;

    await config.update(targetKey, filteredPresets, configTarget);
  }

  /**
   * Removes the preset from the selected scope.
   */
  public async deletePreset(presetName: string, target: 'global' | 'workspace'): Promise<void> {
    const config = vscode.workspace.getConfiguration('contextCopy');
    const targetKey = target === 'workspace' ? 'workspacePresets' : 'globalPresets';
    const targetInspect = config.inspect<CopyPreset[]>(targetKey);

    let currentPresets: CopyPreset[] = [];
    if (target === 'workspace') {
      currentPresets = targetInspect?.workspaceValue || [];
    } else {
      currentPresets = targetInspect?.globalValue || [];
    }

    const updatedPresets = currentPresets.filter(p => p.name !== presetName);

    const configTarget = target === 'workspace' 
      ? vscode.ConfigurationTarget.Workspace 
      : vscode.ConfigurationTarget.Global;

    await config.update(targetKey, updatedPresets, configTarget);
  }
}
