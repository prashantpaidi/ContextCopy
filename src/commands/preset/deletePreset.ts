import * as vscode from 'vscode';
import { PresetService } from '../../services/presetService';
import { PresetTreeViewProvider, PresetTreeItem } from '../../views/presetTreeViewProvider';

export async function deletePresetCommand(
  item: PresetTreeItem,
  presetService: PresetService,
  treeViewProvider: PresetTreeViewProvider
): Promise<void> {
  try {
    if (!item || !item.preset) {
      vscode.window.showErrorMessage('ContextCopy: No preset selected.');
      return;
    }

    const preset = item.preset;

    const confirm = await vscode.window.showWarningMessage(
      `Are you sure you want to delete the preset "${preset.name}" (${preset.scope})?`,
      'Yes',
      'No'
    );

    if (confirm !== 'Yes') {
      return;
    }

    await presetService.deletePreset(preset.name, preset.scope);
    treeViewProvider.refresh();
    vscode.window.showInformationMessage(`ContextCopy: Preset "${preset.name}" deleted successfully.`);
  } catch (err: any) {
    vscode.window.showErrorMessage(`ContextCopy: Failed to delete preset: ${err.message}`);
  }
}
