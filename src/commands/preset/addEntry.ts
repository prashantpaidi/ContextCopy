import * as vscode from 'vscode';
import { PresetService } from '../../services/presetService';
import { PresetTreeViewProvider, PresetTreeItem } from '../../views/presetTreeViewProvider';

export async function addExcludeCommand(
  item: PresetTreeItem,
  presetService: PresetService,
  treeViewProvider: PresetTreeViewProvider
): Promise<void> {
  try {
    if (!item || !item.preset) {
      vscode.window.showErrorMessage('ContextCopy: No preset or item selected.');
      return;
    }

    const preset = item.preset;

    // Prompt for exclude pattern/path
    const excludePattern = await vscode.window.showInputBox({
      prompt: `Enter path or glob pattern to exclude from preset "${preset.name}"`,
      placeHolder: 'e.g. dist, *.log, src/temp'
    });

    if (!excludePattern || excludePattern.trim().length === 0) {
      return;
    }

    const trimmedPattern = excludePattern.trim();

    if (!preset.exclude.includes(trimmedPattern)) {
      preset.exclude.push(trimmedPattern);
      await presetService.savePreset(preset, preset.scope);
      treeViewProvider.refresh();
      vscode.window.showInformationMessage(`ContextCopy: Added exclusion "${trimmedPattern}" to preset "${preset.name}".`);
    } else {
      vscode.window.showWarningMessage(`ContextCopy: Exclusion "${trimmedPattern}" already exists in preset "${preset.name}".`);
    }
  } catch (err: any) {
    vscode.window.showErrorMessage(`ContextCopy: Failed to add exclusion: ${err.message}`);
  }
}
