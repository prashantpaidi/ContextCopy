import * as assert from 'assert';
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { FileTreeProvider, FileTreeItem } from '../../views/fileTreeProvider';

suite('FileTreeProvider Integration Test Suite', () => {
    let fileTreeProvider: FileTreeProvider;
    let workspaceRoot: string;
    let testDir: string;

    suiteSetup(async () => {
        fileTreeProvider = new FileTreeProvider();

        const folders = vscode.workspace.workspaceFolders;
        assert.ok(folders && folders.length > 0);
        workspaceRoot = folders[0].uri.fsPath;
        testDir = path.join(workspaceRoot, 'temp-tree-test');

        if (!fs.existsSync(testDir)) {
            fs.mkdirSync(testDir);
        }

        // Write some files and directories
        fs.writeFileSync(path.join(testDir, 'z_file.txt'), 'content');
        fs.writeFileSync(path.join(testDir, 'a_file.txt'), 'content');
        
        const subFolder = path.join(testDir, 'folder_b');
        if (!fs.existsSync(subFolder)) {
            fs.mkdirSync(subFolder);
        }
        fs.writeFileSync(path.join(subFolder, 'child.txt'), 'content');

        // Write an ignored folder
        const nodeModules = path.join(testDir, 'node_modules');
        if (!fs.existsSync(nodeModules)) {
            fs.mkdirSync(nodeModules);
        }
        fs.writeFileSync(path.join(nodeModules, 'pkg.json'), '{}');
    });

    suiteTeardown(async () => {
        if (fs.existsSync(testDir)) {
            fs.rmSync(testDir, { recursive: true, force: true });
        }
    });

    test('FileTreeProvider - should list children, sort folders first, and ignore node_modules', async () => {
        const rootItem = new FileTreeItem(
            'temp-tree-test',
            vscode.TreeItemCollapsibleState.Collapsed,
            'folder',
            'temp-tree-test',
            testDir,
            vscode.TreeItemCheckboxState.Unchecked
        );

        const children = await fileTreeProvider.getChildren(rootItem);
        
        // Should contain folder_b, a_file.txt, z_file.txt
        assert.strictEqual(children.length, 3);
        
        // Assert folder first sorting
        assert.strictEqual(children[0].label, 'folder_b');
        assert.strictEqual(children[0].type, 'folder');
        
        assert.strictEqual(children[1].label, 'a_file.txt');
        assert.strictEqual(children[1].type, 'file');
        
        assert.strictEqual(children[2].label, 'z_file.txt');
        assert.strictEqual(children[2].type, 'file');

        // Node_modules should be ignored
        const hasNodeModules = children.some(c => c.label === 'node_modules');
        assert.strictEqual(hasNodeModules, false);
    });

    test('FileTreeProvider - should track checkboxes and return selected paths', () => {
        const item1 = new FileTreeItem(
            'file1.ts',
            vscode.TreeItemCollapsibleState.None,
            'file',
            'temp-tree-test/file1.ts',
            path.join(testDir, 'file1.ts'),
            vscode.TreeItemCheckboxState.Unchecked
        );
        const item2 = new FileTreeItem(
            'file2.ts',
            vscode.TreeItemCollapsibleState.None,
            'file',
            'temp-tree-test/file2.ts',
            path.join(testDir, 'file2.ts'),
            vscode.TreeItemCheckboxState.Unchecked
        );

        // Check item1
        fileTreeProvider.handleCheckboxChange([[item1, vscode.TreeItemCheckboxState.Checked]]);
        assert.deepStrictEqual(fileTreeProvider.getSelectedPaths(), ['temp-tree-test/file1.ts']);

        // Check item2
        fileTreeProvider.handleCheckboxChange([[item2, vscode.TreeItemCheckboxState.Checked]]);
        assert.deepStrictEqual(fileTreeProvider.getSelectedPaths().sort(), [
            'temp-tree-test/file1.ts',
            'temp-tree-test/file2.ts'
        ]);

        // Uncheck item1
        fileTreeProvider.handleCheckboxChange([[item1, vscode.TreeItemCheckboxState.Unchecked]]);
        assert.deepStrictEqual(fileTreeProvider.getSelectedPaths(), ['temp-tree-test/file2.ts']);

        // Clear selection
        fileTreeProvider.clearSelection();
        assert.deepStrictEqual(fileTreeProvider.getSelectedPaths(), []);
    });
});
