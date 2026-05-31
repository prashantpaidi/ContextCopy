import * as vscode from 'vscode';
import * as fs from 'fs';
import { FileTreeProvider } from '../../views/fileTreeProvider';
import { FileTraversalService } from '../../services/fileTraversalService';
import { FormatService, FileContentItem } from '../../services/formatService';
import { ClipboardService } from '../../services/clipboardService';

export async function copySelectionCommand(
  fileTreeProvider: FileTreeProvider,
  fileTraversalService: FileTraversalService,
  formatService: FormatService,
  clipboardService: ClipboardService
): Promise<void> {
  try {
    const { include, exclude } = fileTreeProvider.getSelection();
    if (include.length === 0) {
      vscode.window.showWarningMessage('ContextCopy: Please select at least one file or folder from the Workspace Files tree.');
      return;
    }

    // Resolve selection paths using FileTraversalService (treating them as includes/excludes)
    const resolvedFiles = await fileTraversalService.resolvePresetFiles({
      name: 'Selection',
      include,
      exclude
    });

    if (resolvedFiles.length === 0) {
      clipboardService.showInfo('ContextCopy: No files resolved from selection.');
      return;
    }

    const items: FileContentItem[] = [];

    for (const file of resolvedFiles) {
      try {
        const content = await fs.promises.readFile(file.absolutePath, 'utf8');
        items.push({
          relativePath: file.relativePath,
          content,
          status: 'copied'
        });
      } catch (err) {
        console.error(`Failed to read file ${file.absolutePath}`, err);
      }
    }

    if (items.length === 0) {
      clipboardService.showInfo('ContextCopy: Failed to read any file contents from selection.');
      return;
    }

    const formattedText = formatService.formatAsMarkdown(items);
    await clipboardService.copy(formattedText);

    // Reset selection checkboxes
    fileTreeProvider.clearSelection();

    clipboardService.showInfo(`ContextCopy: Copied contents of ${items.length} file(s) from selection to clipboard!`);
  } catch (err: any) {
    clipboardService.showError(`ContextCopy: Failed to copy selection: ${err.message}`);
  }
}
