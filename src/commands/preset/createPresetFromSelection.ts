import * as vscode from 'vscode';
import { PresetService, CopyPreset } from '../../services/presetService';
import { FileTreeProvider } from '../../views/fileTreeProvider';
import { PresetTreeViewProvider } from '../../views/presetTreeViewProvider';

export async function createPresetFromSelectionCommand(
  fileTreeProvider: FileTreeProvider,
  presetService: PresetService,
  presetTreeViewProvider: PresetTreeViewProvider
): Promise<void> {
  try {
    const { include, exclude } = fileTreeProvider.getSelection();
    if (include.length === 0) {
      vscode.window.showWarningMessage('ContextCopy: Please select at least one file or folder from the Workspace Files tree.');
      return;
    }

    // Prompt for preset name
    const name = await vscode.window.showInputBox({
      prompt: 'Enter unique name for the preset',
      placeHolder: 'e.g. frontend, backend, database'
    });
    if (!name || name.trim().length === 0) {
      return;
    }

    // Verify uniqueness of name
    const existingPresets = await presetService.getPresets();
    if (existingPresets.some(p => p.name.toLowerCase() === name.trim().toLowerCase())) {
      vscode.window.showErrorMessage(`ContextCopy: A preset named "${name}" already exists.`);
      return;
    }

    // Select storage target
    const targetSelection = await vscode.window.showQuickPick(
      [
        { label: 'Workspace Configuration (.vscode/settings.json)', value: 'workspace' },
        { label: 'Global Configuration (User Settings)', value: 'global' }
      ],
      { placeHolder: 'Select where to save the preset' }
    );
    if (!targetSelection) {
      return;
    }

    const preset: CopyPreset = {
      name: name.trim(),
      include,
      exclude,
      format: 'markdown'
    };

    const targetScope = targetSelection.value as 'global' | 'workspace';
    await presetService.savePreset(preset, targetScope);

    // Reset selection checkboxes and refresh views
    fileTreeProvider.clearSelection();
    presetTreeViewProvider.refresh();

    vscode.window.showInformationMessage(`ContextCopy: Preset "${preset.name}" created successfully from ${selectedPaths.length} selected item(s)!`);
  } catch (err: any) {
    vscode.window.showErrorMessage(`ContextCopy: Failed to create preset from selection: ${err.message}`);
  }
}
