import * as assert from 'assert';
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { GitService } from '../../services/gitService';
import { FileTraversalService } from '../../services/fileTraversalService';
import { CopyPreset } from '../../services/presetService';

suite('FileTraversalService Integration Test Suite', () => {
    let gitService: GitService;
    let fileTraversalService: FileTraversalService;
    let workspaceRoot: string;
    let testDir: string;

    suiteSetup(async () => {
        gitService = new GitService();
        fileTraversalService = new FileTraversalService(gitService);

        const folders = vscode.workspace.workspaceFolders;
        assert.ok(folders && folders.length > 0);
        workspaceRoot = folders[0].uri.fsPath;
        testDir = path.join(workspaceRoot, 'temp-traversal-test');

        if (!fs.existsSync(testDir)) {
            fs.mkdirSync(testDir);
        }

        // 1. Write text file
        fs.writeFileSync(path.join(testDir, 'text.ts'), 'console.log("hello");');

        // 2. Write log file (to test glob exclusion)
        fs.writeFileSync(path.join(testDir, 'temp.log'), 'some log information');

        // 3. Write binary extension file (.png)
        fs.writeFileSync(path.join(testDir, 'binary.png'), 'fake image content');

        // 4. Write raw binary content file (containing null byte)
        const binaryBuffer = Buffer.alloc(10);
        binaryBuffer.write('hello');
        binaryBuffer[5] = 0; // Null byte
        fs.writeFileSync(path.join(testDir, 'binary-raw.dat'), binaryBuffer);

        // 5. Write oversized file (>1MB)
        const largeBuffer = Buffer.alloc(1024 * 1024 + 100); // 1MB + 100 bytes
        fs.writeFileSync(path.join(testDir, 'large.txt'), largeBuffer);
    });

    suiteTeardown(async () => {
        if (fs.existsSync(testDir)) {
            fs.rmSync(testDir, { recursive: true, force: true });
        }
    });

    test('FileTraversalService - should resolve text file but skip glob excluded files', async () => {
        const preset: CopyPreset = {
            name: 'test-exclude',
            include: ['temp-traversal-test'],
            exclude: ['**/*.log']
        };

        const resolved = await fileTraversalService.resolvePresetFiles(preset);
        const relativePaths = resolved.map(f => f.relativePath.replace(/\\/g, '/'));

        // Should include text.ts
        assert.ok(relativePaths.includes('temp-traversal-test/text.ts'));
        // Should exclude temp.log due to glob pattern
        assert.ok(!relativePaths.includes('temp-traversal-test/temp.log'));
    });

    test('FileTraversalService - should skip binary files by extension or null-byte detection', async () => {
        const preset: CopyPreset = {
            name: 'test-binary',
            include: ['temp-traversal-test'],
            exclude: []
        };

        const resolved = await fileTraversalService.resolvePresetFiles(preset);
        const relativePaths = resolved.map(f => f.relativePath.replace(/\\/g, '/'));

        // Should include text.ts
        assert.ok(relativePaths.includes('temp-traversal-test/text.ts'));
        // Should exclude binary.png (extension check)
        assert.ok(!relativePaths.includes('temp-traversal-test/binary.png'));
        // Should exclude binary-raw.dat (null-byte content check)
        assert.ok(!relativePaths.includes('temp-traversal-test/binary-raw.dat'));
    });

    test('FileTraversalService - should skip files exceeding 1MB size limit', async () => {
        const preset: CopyPreset = {
            name: 'test-size',
            include: ['temp-traversal-test'],
            exclude: []
        };

        const resolved = await fileTraversalService.resolvePresetFiles(preset);
        const relativePaths = resolved.map(f => f.relativePath.replace(/\\/g, '/'));

        // Should include text.ts
        assert.ok(relativePaths.includes('temp-traversal-test/text.ts'));
        // Should exclude large.txt (>1MB)
        assert.ok(!relativePaths.includes('temp-traversal-test/large.txt'));
    });

    test('FileTraversalService - should resolve files using gitignore-style glob pattern in include', async () => {
        const preset: CopyPreset = {
            name: 'test-glob-include',
            include: ['temp-traversal-test/**/*.ts'],
            exclude: []
        };

        const resolved = await fileTraversalService.resolvePresetFiles(preset);
        const relativePaths = resolved.map(f => f.relativePath.replace(/\\/g, '/'));

        // Should include text.ts
        assert.ok(relativePaths.includes('temp-traversal-test/text.ts'));
        // Should NOT include temp.log
        assert.ok(!relativePaths.includes('temp-traversal-test/temp.log'));
    });
});
