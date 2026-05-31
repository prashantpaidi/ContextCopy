import * as assert from 'assert';
import * as vscode from 'vscode';
import { PresetService, CopyPreset } from '../../services/presetService';

suite('PresetService Integration Test Suite', () => {
    let presetService: PresetService;

    suiteSetup(() => {
        presetService = new PresetService();
    });

    setup(async () => {
        const config = vscode.workspace.getConfiguration('contextCopy');
        await config.update('globalPresets', undefined, vscode.ConfigurationTarget.Global);
        await config.update('workspacePresets', undefined, vscode.ConfigurationTarget.Workspace);
    });

    teardown(async () => {
        const config = vscode.workspace.getConfiguration('contextCopy');
        await config.update('globalPresets', undefined, vscode.ConfigurationTarget.Global);
        await config.update('workspacePresets', undefined, vscode.ConfigurationTarget.Workspace);
    });

    test('PresetService - should save and retrieve workspace preset', async () => {
        const preset: CopyPreset = {
            name: 'ws-test',
            include: ['src'],
            exclude: ['dist'],
            format: 'markdown'
        };

        await presetService.savePreset(preset, 'workspace');

        const presets = await presetService.getPresets();
        assert.strictEqual(presets.length, 1);
        assert.strictEqual(presets[0].name, 'ws-test');
        assert.strictEqual(presets[0].scope, 'workspace');
        assert.deepStrictEqual(presets[0].include, ['src']);
        assert.deepStrictEqual(presets[0].exclude, ['dist']);
        assert.strictEqual(presets[0].format, 'markdown');
    });

    test('PresetService - should save and retrieve global preset', async () => {
        const preset: CopyPreset = {
            name: 'global-test',
            include: ['src/api'],
            exclude: [],
            format: 'diff'
        };

        await presetService.savePreset(preset, 'global');

        const presets = await presetService.getPresets();
        assert.strictEqual(presets.length, 1);
        assert.strictEqual(presets[0].name, 'global-test');
        assert.strictEqual(presets[0].scope, 'global');
        assert.deepStrictEqual(presets[0].include, ['src/api']);
        assert.deepStrictEqual(presets[0].exclude, []);
        assert.strictEqual(presets[0].format, 'diff');
    });

    test('PresetService - should resolve conflict in favor of workspace preset', async () => {
        const globalPreset: CopyPreset = {
            name: 'conflict-test',
            include: ['src/global'],
            exclude: [],
            format: 'markdown'
        };

        const workspacePreset: CopyPreset = {
            name: 'conflict-test',
            include: ['src/workspace'],
            exclude: ['dist'],
            format: 'diff'
        };

        await presetService.savePreset(globalPreset, 'global');
        await presetService.savePreset(workspacePreset, 'workspace');

        const presets = await presetService.getPresets();
        assert.strictEqual(presets.length, 1);
        assert.strictEqual(presets[0].name, 'conflict-test');
        assert.strictEqual(presets[0].scope, 'workspace');
        assert.deepStrictEqual(presets[0].include, ['src/workspace']);
        assert.strictEqual(presets[0].format, 'diff');
    });

    test('PresetService - should delete presets correctly', async () => {
        const preset1: CopyPreset = {
            name: 'del-workspace',
            include: ['src'],
            exclude: []
        };
        const preset2: CopyPreset = {
            name: 'del-global',
            include: ['lib'],
            exclude: []
        };

        await presetService.savePreset(preset1, 'workspace');
        await presetService.savePreset(preset2, 'global');

        let presets = await presetService.getPresets();
        assert.strictEqual(presets.length, 2);

        await presetService.deletePreset('del-workspace', 'workspace');
        presets = await presetService.getPresets();
        assert.strictEqual(presets.length, 1);
        assert.strictEqual(presets[0].name, 'del-global');

        await presetService.deletePreset('del-global', 'global');
        presets = await presetService.getPresets();
        assert.strictEqual(presets.length, 0);
    });
});
