import * as vscode from 'vscode';
import { GitService } from '../services/gitService';
import { FormatService, FileContentItem } from '../services/formatService';
import { ClipboardService } from '../services/clipboardService';

export async function copyUncommittedCommand(
    gitService: GitService,
    formatService: FormatService,
    clipboardService: ClipboardService,
    format?: 'diff' | 'content'
): Promise<void> {
    try {
        const activeEditor = vscode.window.activeTextEditor;
        const gitRoot = await gitService.getGitRoot(activeEditor);

        const changes = await gitService.getUncommittedChanges(gitRoot);
        if (changes.length === 0) {
            clipboardService.showInfo('No uncommitted changes found in the repository.');
            return;
        }

        let selectedFormat = format;

        if (!selectedFormat) {
            const formatOptions = [
                {
                    label: '$(diff) Copy Diff',
                    description: 'Unified patch format of all unstaged and staged changes',
                    value: 'diff'
                },
                {
                    label: '$(file-code) Copy File Contents',
                    description: 'Markdown code blocks with full content of new/modified files',
                    value: 'content'
                }
            ];

            const selection = await vscode.window.showQuickPick(formatOptions, {
                placeHolder: 'Select output format for uncommitted changes'
            });

            if (!selection) {
                return; // User cancelled
            }
            selectedFormat = selection.value as 'diff' | 'content';
        }

        let formattedText = '';

        if (selectedFormat === 'diff') {
            const rawDiff = await gitService.getUncommittedDiff(gitRoot);
            formattedText = formatService.formatDiff(rawDiff);
            await clipboardService.copy(formattedText);
            clipboardService.showInfo('Copied uncommitted changes diff to clipboard!');
        } else if (selectedFormat === 'content') {
            const items: FileContentItem[] = [];

            for (const change of changes) {
                if (change.status === 'deleted') {
                    continue; // Skip deleted files for full content copy
                }

                const exists = await gitService.fileExists(change.absolutePath);
                if (exists) {
                    const content = await gitService.getWorkspaceFileContent(change.absolutePath);
                    items.push({
                        relativePath: change.relativePath,
                        content,
                        status: change.status
                    });
                }
            }

            if (items.length === 0) {
                clipboardService.showInfo('No files available to copy contents.');
                return;
            }

            formattedText = formatService.formatAsMarkdown(items);
            await clipboardService.copy(formattedText);
            clipboardService.showInfo(`Copied contents of ${items.length} modified file(s) to clipboard!`);
        }
    } catch (err: any) {
        clipboardService.showError(`ContextCopy: ${err.message}`);
    }
}
