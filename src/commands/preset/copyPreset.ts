import * as vscode from 'vscode';
import * as fs from 'fs';
import { PresetService, CopyPreset } from '../../services/presetService';
import { FileTraversalService } from '../../services/fileTraversalService';
import { FormatService, FileContentItem } from '../../services/formatService';
import { ClipboardService } from '../../services/clipboardService';
import { GitService } from '../../services/gitService';
import { PresetTreeItem } from '../../views/presetTreeViewProvider';

export async function copyPresetCommand(
  item: PresetTreeItem | undefined,
  presetService: PresetService,
  fileTraversalService: FileTraversalService,
  formatService: FormatService,
  clipboardService: ClipboardService,
  gitService: GitService
): Promise<void> {
  try {
    let preset: CopyPreset | undefined;

    if (item && item.preset) {
      preset = item.preset;
    } else {
      // Direct call (e.g. Command Palette) - quick pick select
      const presets = await presetService.getPresets();
      if (presets.length === 0) {
        clipboardService.showInfo('ContextCopy: No presets configured.');
        return;
      }

      const selection = await vscode.window.showQuickPick(
        presets.map(p => ({
          label: p.name,
          description: p.scope === 'workspace' ? '(Workspace)' : '(Global)',
          preset: p
        })),
        { placeHolder: 'Select a preset to copy contents' }
      );

      if (!selection) {
        return;
      }
      preset = selection.preset;
    }

    // Resolve included and non-excluded files
    const resolvedFiles = await fileTraversalService.resolvePresetFiles(preset);
    if (resolvedFiles.length === 0) {
      clipboardService.showInfo(`ContextCopy: No files resolved for preset "${preset.name}".`);
      return;
    }

    const format = preset.format || 'markdown';
    let formattedText = '';

    if (format === 'diff') {
      const activeEditor = vscode.window.activeTextEditor;
      let gitRoot: string;
      try {
        gitRoot = await gitService.getGitRoot(activeEditor);
      } catch (err: any) {
        clipboardService.showError(`ContextCopy: Git repository required for diff format: ${err.message}`);
        return;
      }

      const absolutePaths = resolvedFiles.map(f => f.absolutePath);
      const rawDiff = await gitService.getDiffForFiles(gitRoot, absolutePaths);
      formattedText = formatService.formatDiff(rawDiff);

      await clipboardService.copy(formattedText);
      clipboardService.showInfo(`ContextCopy: Copied diff for preset "${preset.name}" to clipboard!`);
    } else {
      // Format as Markdown with code blocks
      const items: FileContentItem[] = [];

      for (const file of resolvedFiles) {
        try {
          const content = await fs.promises.readFile(file.absolutePath, 'utf8');
          items.push({
            relativePath: file.relativePath,
            content,
            status: 'preset'
          });
        } catch (err) {
          console.error(`Failed to read file ${file.absolutePath}`, err);
        }
      }

      if (items.length === 0) {
        clipboardService.showInfo(`ContextCopy: Failed to read file contents for preset "${preset.name}".`);
        return;
      }

      formattedText = formatService.formatAsMarkdown(items);
      await clipboardService.copy(formattedText);
      clipboardService.showInfo(`ContextCopy: Copied contents of ${items.length} file(s) for preset "${preset.name}" to clipboard!`);
    }
  } catch (err: any) {
    clipboardService.showError(`ContextCopy: ${err.message}`);
  }
}
