import * as vscode from 'vscode';
import { GitService } from '../services/gitService';
import { FormatService, FileContentItem } from '../services/formatService';
import { ClipboardService } from '../services/clipboardService';

export async function copySpecificCommitCommand(
    gitService: GitService,
    formatService: FormatService,
    clipboardService: ClipboardService
): Promise<void> {
    try {
        const activeEditor = vscode.window.activeTextEditor;
        const gitRoot = await gitService.getGitRoot(activeEditor);

        const commits = await gitService.getRecentCommits(gitRoot);
        if (commits.length === 0) {
            clipboardService.showInfo('No commits found in the repository.');
            return;
        }

        const commitOptions = commits.map(commit => ({
            label: `$(git-commit) ${commit.hash}`,
            description: commit.subject,
            detail: `${commit.author} • ${commit.date}`,
            commit
        }));

        const selectedCommitOption = await vscode.window.showQuickPick(commitOptions, {
            placeHolder: 'Select a commit to copy changes from'
        });

        if (!selectedCommitOption) {
            return; // User cancelled
        }

        const commit = selectedCommitOption.commit;

        const formatOptions = [
            {
                label: '$(diff) Copy Diff',
                description: 'Show diff of this commit (git show)',
                value: 'diff'
            },
            {
                label: '$(file-code) Copy File Contents',
                description: 'Full content of all modified/created files in this commit',
                value: 'content'
            }
        ];

        const selectedFormatOption = await vscode.window.showQuickPick(formatOptions, {
            placeHolder: `Select output format for commit ${commit.hash}`
        });

        if (!selectedFormatOption) {
            return; // User cancelled
        }

        let formattedText = '';

        if (selectedFormatOption.value === 'diff') {
            const rawDiff = await gitService.getCommitDiff(gitRoot, commit.hash);
            formattedText = formatService.formatDiff(rawDiff);
            await clipboardService.copy(formattedText);
            clipboardService.showInfo(`Copied diff of commit ${commit.hash} to clipboard!`);
        } else if (selectedFormatOption.value === 'content') {
            const changes = await gitService.getCommitChanges(gitRoot, commit.hash);
            const items: FileContentItem[] = [];

            for (const change of changes) {
                if (change.status === 'deleted') {
                    continue; // Skip deleted files for full content copy
                }

                try {
                    const content = await gitService.getFileContentAtCommit(
                        gitRoot,
                        change.relativePath,
                        commit.hash
                    );
                    items.push({
                        relativePath: change.relativePath,
                        content,
                        status: change.status
                    });
                } catch (err) {
                    // Log or handle individual file failures if needed, but continue with others
                    console.error(`Failed to get content for ${change.relativePath} at ${commit.hash}`, err);
                }
            }

            if (items.length === 0) {
                clipboardService.showInfo('No files available in this commit to copy contents.');
                return;
            }

            formattedText = formatService.formatAsMarkdown(items);
            await clipboardService.copy(formattedText);
            clipboardService.showInfo(`Copied contents of ${items.length} file(s) from commit ${commit.hash} to clipboard!`);
        }
    } catch (err: any) {
        clipboardService.showError(`ContextCopy: ${err.message}`);
    }
}
