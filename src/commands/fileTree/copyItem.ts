import * as vscode from 'vscode';
import * as fs from 'fs';
import { FileTreeItem } from '../../views/fileTreeProvider';
import { FileTraversalService } from '../../services/fileTraversalService';
import { FormatService, FileContentItem } from '../../services/formatService';
import { ClipboardService } from '../../services/clipboardService';

export async function copyItemCommand(
  item: FileTreeItem,
  fileTraversalService: FileTraversalService,
  formatService: FormatService,
  clipboardService: ClipboardService
): Promise<void> {
  try {
    if (!item) {
      return;
    }

    let resolvedFiles: { relativePath: string; absolutePath: string }[] = [];

    if (item.type === 'file') {
      resolvedFiles = [{
        relativePath: item.relativePath,
        absolutePath: item.absolutePath
      }];
    } else {
      // It's a folder, resolve files inside it
      resolvedFiles = await fileTraversalService.resolvePresetFiles({
        name: item.label,
        include: [item.relativePath],
        exclude: []
      });
    }

    if (resolvedFiles.length === 0) {
      clipboardService.showInfo(`ContextCopy: No files found in "${item.label}".`);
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
      clipboardService.showInfo(`ContextCopy: Failed to read any file contents from "${item.label}".`);
      return;
    }

    const formattedText = formatService.formatAsMarkdown(items);
    await clipboardService.copy(formattedText);

    clipboardService.showInfo(`ContextCopy: Copied contents of ${items.length} file(s) from "${item.label}" to clipboard!`);
  } catch (err: any) {
    clipboardService.showError(`ContextCopy: Failed to copy "${item.label}": ${err.message}`);
  }
}
