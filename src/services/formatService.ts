import * as path from 'path';

export interface FileContentItem {
    relativePath: string;
    content: string;
    status: string;
}

export class FormatService {
    /**
     * Maps file extensions to markdown language identifiers.
     */
    private getLanguageId(filePath: string): string {
        const ext = path.extname(filePath).toLowerCase();
        const map: { [key: string]: string } = {
            '.ts': 'typescript',
            '.tsx': 'typescriptreact',
            '.js': 'javascript',
            '.jsx': 'javascriptreact',
            '.json': 'json',
            '.html': 'html',
            '.css': 'css',
            '.md': 'markdown',
            '.py': 'python',
            '.rs': 'rust',
            '.go': 'go',
            '.java': 'java',
            '.c': 'c',
            '.cpp': 'cpp',
            '.h': 'cpp',
            '.cs': 'csharp',
            '.sh': 'bash',
            '.bash': 'bash',
            '.yml': 'yaml',
            '.yaml': 'yaml',
            '.xml': 'xml',
            '.sql': 'sql',
            '.ini': 'ini',
            '.toml': 'toml',
            '.bat': 'bat',
            '.cmd': 'bat',
            '.ps1': 'powershell'
        };
        return map[ext] || '';
    }

    /**
     * Formats multiple files and their contents into a markdown document.
     */
    public formatAsMarkdown(items: FileContentItem[]): string {
        if (items.length === 0) {
            return 'No file changes to copy.';
        }

        let output = '## Copied Files:\n';
        for (const item of items) {
            output += `- ${item.relativePath.replace(/\\/g, '/')}\n`;
        }
        output += '\n';

        for (const item of items) {
            const lang = this.getLanguageId(item.relativePath);
            const statusUpper = item.status.toUpperCase();
            
            output += `### File: ${item.relativePath.replace(/\\/g, '/')} (${statusUpper})\n`;
            output += '```' + lang + '\n';
            output += item.content;
            if (!item.content.endsWith('\n') && item.content.length > 0) {
                output += '\n';
            }
            output += '```\n\n';
        }

        return output.trim();
    }

    /**
     * Formats the diff to ensure it's clean and optionally wrapped in markdown.
     */
    public formatDiff(diffText: string): string {
        if (!diffText.trim()) {
            return 'No diff changes to copy.';
        }
        return diffText.trim();
    }
}
