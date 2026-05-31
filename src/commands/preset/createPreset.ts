import * as vscode from 'vscode';
import * as path from 'path';
import { PresetService, CopyPreset } from '../../services/presetService';
import { PresetTreeViewProvider } from '../../views/presetTreeViewProvider';

export async function createPresetCommand(
  presetService: PresetService,
  treeViewProvider: PresetTreeViewProvider
): Promise<void> {
  try {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      vscode.window.showErrorMessage('ContextCopy: No workspace folder open.');
      return;
    }
    const rootPath = workspaceFolders[0].uri.fsPath;

    // Prompt for preset name
    const name = await vscode.window.showInputBox({
      prompt: 'Enter unique name for the preset',
      placeHolder: 'e.g. frontend, backend, api'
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

    // Select directories/files to include
    const options: vscode.OpenDialogOptions = {
      canSelectFiles: true,
      canSelectFolders: true,
      canSelectMany: true,
      openLabel: 'Select Files/Folders to Include',
      defaultUri: workspaceFolders[0].uri
    };

    const uris = await vscode.window.showOpenDialog(options);
    if (!uris || uris.length === 0) {
      return;
    }

    const includePaths = uris.map(uri => {
      let rel = path.relative(rootPath, uri.fsPath).replace(/\\/g, '/');
      // If the selection is the workspace root itself, represent it as "." or ""
      if (rel === '') {
        rel = '.';
      }
      return rel;
    });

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
      include: includePaths,
      exclude: [],
      format: 'markdown'
    };

    const targetScope = targetSelection.value as 'global' | 'workspace';
    await presetService.savePreset(preset, targetScope);
    treeViewProvider.refresh();
    vscode.window.showInformationMessage(`ContextCopy: Preset "${preset.name}" created successfully!`);
  } catch (err: any) {
    vscode.window.showErrorMessage(`ContextCopy: Failed to create preset: ${err.message}`);
  }
}
