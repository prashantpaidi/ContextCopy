import * as vscode from 'vscode';

export class ClipboardService {
    /**
     * Copies the provided text to the system clipboard.
     */
    public async copy(text: string): Promise<void> {
        await vscode.env.clipboard.writeText(text);
    }

    /**
     * Shows a standard VS Code information message.
     */
    public showInfo(message: string): void {
        vscode.window.showInformationMessage(message);
    }

    /**
     * Shows a standard VS Code error message.
     */
    public showError(message: string): void {
        vscode.window.showErrorMessage(message);
    }
}
