import * as vscode from 'vscode';
import { GitService } from './services/gitService';
import { FormatService } from './services/formatService';
import { ClipboardService } from './services/clipboardService';
import { copyUncommittedCommand } from './commands/copyUncommitted';
import { copySpecificCommitCommand } from './commands/copyCommit';

export function activate(context: vscode.ExtensionContext) {
    const gitService = new GitService();
    const formatService = new FormatService();
    const clipboardService = new ClipboardService();

    const disposableCopyUncommitted = vscode.commands.registerCommand(
        'context-copy.copyUncommittedChanges',
        () => copyUncommittedCommand(gitService, formatService, clipboardService)
    );

    const disposableCopyCommit = vscode.commands.registerCommand(
        'context-copy.copySpecificCommit',
        () => copySpecificCommitCommand(gitService, formatService, clipboardService)
    );

    context.subscriptions.push(disposableCopyUncommitted, disposableCopyCommit);
}

export function deactivate() {}
