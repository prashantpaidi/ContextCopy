import * as assert from 'assert';
import * as vscode from 'vscode';
import { FormatService } from '../../services/formatService';

suite('ContextCopy Extension Test Suite', () => {
    suiteSetup(() => {
        vscode.window.showInformationMessage('Starting ContextCopy tests...');
    });

    test('Extension commands should be registered in VS Code', async () => {
        const ext = vscode.extensions.getExtension('context-copy.context-copy');
        assert.ok(ext, 'Extension context-copy.context-copy should be found');
        await ext.activate();

        const commands = await vscode.commands.getCommands(true);
        const registered = commands.filter(cmd => cmd.startsWith('context-copy.'));
        
        assert.strictEqual(
            registered.includes('context-copy.copyUncommittedChanges'),
            true,
            'context-copy.copyUncommittedChanges command is not registered'
        );
        assert.strictEqual(
            registered.includes('context-copy.copySpecificCommit'),
            true,
            'context-copy.copySpecificCommit command is not registered'
        );
    });

    test('FormatService - should format changes as markdown correctly', () => {
        const formatService = new FormatService();
        const items = [
            {
                relativePath: 'src/test.ts',
                content: "console.log('hello');",
                status: 'modified'
            },
            {
                relativePath: 'README.md',
                content: '# ContextCopy',
                status: 'added'
            }
        ];

        const formatted = formatService.formatAsMarkdown(items);
        
        assert.ok(
            formatted.includes('### File: src/test.ts (MODIFIED)'),
            'Should contain the formatted header for modified ts file'
        );
        assert.ok(
            formatted.includes('```typescript'),
            'Should detect typescript language identifier'
        );
        assert.ok(
            formatted.includes("console.log('hello');"),
            'Should contain the ts file content'
        );
        assert.ok(
            formatted.includes('### File: README.md (ADDED)'),
            'Should contain the formatted header for added md file'
        );
        assert.ok(
            formatted.includes('```markdown'),
            'Should detect markdown language identifier'
        );
        assert.ok(
            formatted.includes('# ContextCopy'),
            'Should contain the md file content'
        );
    });
});
