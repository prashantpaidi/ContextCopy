import * as vscode from 'vscode';
import { FileTreeProvider } from '../../views/fileTreeProvider';

export async function configureFiltersCommand(
  fileTreeProvider: FileTreeProvider
): Promise<void> {
  const config = vscode.workspace.getConfiguration('contextCopy.fileTree');
  const currentInclude = config.get<string[]>('include') || [];
  const currentExclude = config.get<string[]>('exclude') || [];

  const includeInput = await vscode.window.showInputBox({
    title: 'Configure File Tree Include Patterns',
    prompt: 'Enter comma-separated patterns or regex (e.g. *.ts, src, /^src\\/views\\/.*$/). Leave empty to include all.',
    value: currentInclude.join(', '),
    placeHolder: 'e.g. *.ts, src, /regex/'
  });

  if (includeInput === undefined) {
    return; // Cancelled
  }

  const excludeInput = await vscode.window.showInputBox({
    title: 'Configure File Tree Exclude Patterns',
    prompt: 'Enter comma-separated patterns or regex to exclude (e.g. dist, *.log, /\\.test\\.ts$/).',
    value: currentExclude.join(', '),
    placeHolder: 'e.g. dist, *.log, /regex/'
  });

  if (excludeInput === undefined) {
    return; // Cancelled
  }

  const newInclude = includeInput.split(',')
    .map(p => p.trim())
    .filter(p => p.length > 0);

  const newExclude = excludeInput.split(',')
    .map(p => p.trim())
    .filter(p => p.length > 0);

  const target = vscode.workspace.workspaceFolders 
    ? vscode.ConfigurationTarget.Workspace 
    : vscode.ConfigurationTarget.Global;

  await config.update('include', newInclude, target);
  await config.update('exclude', newExclude, target);

  vscode.window.showInformationMessage('ContextCopy: File tree filters updated.');
}
