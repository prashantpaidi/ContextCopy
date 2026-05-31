import * as vscode from 'vscode';
import { PresetService } from '../../services/presetService';
import { PresetTreeViewProvider, PresetTreeItem } from '../../views/presetTreeViewProvider';

export async function editPresetCommand(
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

    // Prompt to edit includes (comma-separated list)
    const includesStr = await vscode.window.showInputBox({
      prompt: `Edit include paths for preset "${preset.name}" (comma-separated)`,
      value: preset.include.join(', ')
    });
    if (includesStr === undefined) {
      return; // Cancelled
    }

    // Prompt to edit excludes (comma-separated list)
    const excludesStr = await vscode.window.showInputBox({
      prompt: `Edit exclude paths for preset "${preset.name}" (comma-separated)`,
      value: preset.exclude.join(', ')
    });
    if (excludesStr === undefined) {
      return; // Cancelled
    }

    // Prompt for default copy format
    const formatSelection = await vscode.window.showQuickPick(
      [
        { label: '$(file-code) Markdown (Full file contents)', value: 'markdown' },
        { label: '$(diff) Diff (Unified patch)', value: 'diff' }
      ],
      { placeHolder: `Select default copy format for preset "${preset.name}"` }
    );
    if (!formatSelection) {
      return; // Cancelled
    }

    // Update preset values
    preset.include = includesStr.split(',')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    preset.exclude = excludesStr.split(',')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    preset.format = formatSelection.value.includes('diff') ? 'diff' : 'markdown';

    await presetService.savePreset(preset, preset.scope);
    treeViewProvider.refresh();
    vscode.window.showInformationMessage(`ContextCopy: Preset "${preset.name}" updated successfully!`);
  } catch (err: any) {
    vscode.window.showErrorMessage(`ContextCopy: Failed to edit preset: ${err.message}`);
  }
}
