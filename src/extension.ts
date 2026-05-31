import * as vscode from 'vscode';
import { GitService } from './services/gitService';
import { FormatService } from './services/formatService';
import { ClipboardService } from './services/clipboardService';
import { copyUncommittedCommand } from './commands/copyUncommitted';
import { copySpecificCommitCommand } from './commands/copyCommit';
import { PresetService } from './services/presetService';
import { FileTraversalService } from './services/fileTraversalService';
import { PresetTreeViewProvider } from './views/presetTreeViewProvider';
import { createPresetCommand } from './commands/preset/createPreset';
import { addExcludeCommand } from './commands/preset/addEntry';
import { editPresetCommand } from './commands/preset/renamePreset';
import { deletePresetCommand } from './commands/preset/deletePreset';
import { copyPresetCommand } from './commands/preset/copyPreset';
import { FileTreeProvider } from './views/fileTreeProvider';
import { createPresetFromSelectionCommand } from './commands/preset/createPresetFromSelection';
import { copySelectionCommand } from './commands/preset/copySelection';
import { copyItemCommand } from './commands/fileTree/copyItem';
import { configureFiltersCommand } from './commands/fileTree/configureFilters';

export function activate(context: vscode.ExtensionContext) {
    const gitService = new GitService();
    const formatService = new FormatService();
    const clipboardService = new ClipboardService();
    const presetService = new PresetService(context);
    const fileTraversalService = new FileTraversalService(gitService);

    // Register File Tree Sidebar view (with checkboxes)
    const fileTreeProvider = new FileTreeProvider(fileTraversalService);
    const fileTreeView = vscode.window.createTreeView('contextCopy.fileTree', {
        treeDataProvider: fileTreeProvider,
        showCollapseAll: true
    });
    
    // Setup dynamic description helper
    const updateTreeViewDescription = () => {
        const include = fileTreeProvider.includeFilters;
        const exclude = fileTreeProvider.excludeFilters;
        const incStr = include.length > 0 ? include.join(', ') : '*';
        const excStr = exclude.length > 0 ? exclude.join(', ') : 'none';
        fileTreeView.description = `Inc: ${incStr} | Exc: ${excStr}`;
    };

    // Perform initial update of filters asynchronously during activation
    fileTreeProvider.updateFilters().then(() => {
        updateTreeViewDescription();
    });

    // Listen to native checkbox state changes
    const disposableCheckboxChange = fileTreeView.onDidChangeCheckboxState(e => {
        fileTreeProvider.handleCheckboxChange(e.items);
    });

    // Listen to configuration changes to update filters dynamically
    const disposableConfigChange = vscode.workspace.onDidChangeConfiguration(async e => {
        if (e.affectsConfiguration('contextCopy.fileTree.include') || e.affectsConfiguration('contextCopy.fileTree.exclude')) {
            await fileTreeProvider.updateFilters();
            updateTreeViewDescription();
            fileTreeProvider.refresh();
        }
    });

    // Register Saved Presets Sidebar view
    const presetTreeViewProvider = new PresetTreeViewProvider(presetService);
    vscode.window.registerTreeDataProvider('contextCopy.presets', presetTreeViewProvider);

    // Existing commands
    const disposableCopyUncommitted = vscode.commands.registerCommand(
        'context-copy.copyUncommittedChanges',
        () => copyUncommittedCommand(gitService, formatService, clipboardService)
    );

    const disposableCopyCommit = vscode.commands.registerCommand(
        'context-copy.copySpecificCommit',
        () => copySpecificCommitCommand(gitService, formatService, clipboardService)
    );

    // Preset commands
    const disposableCreatePreset = vscode.commands.registerCommand(
        'contextCopy.presets.create',
        () => createPresetCommand(presetService, presetTreeViewProvider)
    );

    const disposableAddExclude = vscode.commands.registerCommand(
        'contextCopy.presets.addExclude',
        (item) => addExcludeCommand(item, presetService, presetTreeViewProvider)
    );

    const disposableRunPreset = vscode.commands.registerCommand(
        'contextCopy.presets.run',
        (item) => copyPresetCommand(item, presetService, fileTraversalService, formatService, clipboardService, gitService)
    );

    const disposableEditPreset = vscode.commands.registerCommand(
        'contextCopy.presets.edit',
        (item) => editPresetCommand(item, presetService, presetTreeViewProvider)
    );

    const disposableDeletePreset = vscode.commands.registerCommand(
        'contextCopy.presets.delete',
        (item) => deletePresetCommand(item, presetService, presetTreeViewProvider)
    );

    const disposableCreatePresetFromSelection = vscode.commands.registerCommand(
        'contextCopy.fileTree.createPresetFromSelection',
        () => createPresetFromSelectionCommand(fileTreeProvider, presetService, presetTreeViewProvider)
    );

    const disposableCopySelection = vscode.commands.registerCommand(
        'contextCopy.fileTree.copySelection',
        () => copySelectionCommand(fileTreeProvider, fileTraversalService, formatService, clipboardService)
    );

    // File Tree Item commands
    const disposableCopyItem = vscode.commands.registerCommand(
        'contextCopy.fileTree.copyItem',
        (item) => copyItemCommand(item, fileTraversalService, formatService, clipboardService)
    );

    const disposableConfigureFilters = vscode.commands.registerCommand(
        'contextCopy.fileTree.configureFilters',
        () => configureFiltersCommand(fileTreeProvider)
    );

    context.subscriptions.push(
        disposableCheckboxChange,
        disposableConfigChange,
        disposableCopyUncommitted,
        disposableCopyCommit,
        disposableCreatePreset,
        disposableAddExclude,
        disposableRunPreset,
        disposableEditPreset,
        disposableDeletePreset,
        disposableCreatePresetFromSelection,
        disposableCopySelection,
        disposableCopyItem,
        disposableConfigureFilters
    );
}

export function deactivate() {}
