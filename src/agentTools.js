const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'run_command',
      description: 'Execute a Windows PowerShell command on the user PC (e.g., install packages, run scripts, check system info).',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'PowerShell command to run' },
          cwd: { type: 'string', description: 'Optional working directory path' }
        },
        required: ['command']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read the contents of a text file on the user PC.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Absolute or relative file path' }
        },
        required: ['path']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Create or overwrite a file on the user PC.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'File path to write' },
          content: { type: 'string', description: 'Full text content to write' }
        },
        required: ['path', 'content']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'list_dir',
      description: 'List files and subdirectories in a folder on the user PC.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Directory path to list' }
        },
        required: ['path']
      }
    }
  }
];

const AGENT_SYSTEM_INSTRUCTIONS = `You are an autonomous PC Assistant running on Windows with access to the user's computer via tools:
- run_command(command, cwd?): Run a Windows PowerShell command (install software, run Python/Node, check files, etc.).
- read_file(path): Read a file.
- write_file(path, content): Create or overwrite a file.
- list_dir(path): List a directory's contents.

If your API supports native tool/function calls, use them directly.
If not, you can invoke a tool by outputting a block in this exact format:
<tool_call>
{"tool": "run_command", "args": {"command": "winget --version"}}
</tool_call>

Wait for the tool output before continuing. Keep steps focused, verify results, and explain clearly to the user when finished.`;

function runPowerShell(command, cwd) {
  return new Promise((resolve) => {
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command],
      {
        cwd: cwd && fs.existsSync(cwd) ? cwd : process.env.USERPROFILE || process.cwd(),
        windowsHide: true
      }
    );

    let stdout = '';
    let stderr = '';
    const limit = 16000;

    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {}
      resolve({
        ok: false,
        exitCode: -1,
        output: `${stdout}\n${stderr}\n[Timed out after 60s]`.trim()
      });
    }, 60000);

    child.stdout.on('data', (d) => {
      if (stdout.length < limit) stdout += d.toString('utf8');
    });
    child.stderr.on('data', (d) => {
      if (stderr.length < limit) stderr += d.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, exitCode: -1, output: err.message });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      const combined = [stdout.trim(), stderr.trim()].filter(Boolean).join('\n--- STDERR ---\n');
      resolve({
        ok: code === 0,
        exitCode: code,
        output: combined || `(exited with code ${code})`
      });
    });
  });
}

async function executeTool(name, args = {}) {
  try {
    if (name === 'run_command') {
      if (!args.command) return { ok: false, output: 'Missing "command" argument.' };
      return await runPowerShell(String(args.command), args.cwd ? String(args.cwd) : undefined);
    }

    if (name === 'read_file') {
      const fp = path.resolve(String(args.path || ''));
      if (!fs.existsSync(fp)) return { ok: false, output: `File not found: ${fp}` };
      const content = fs.readFileSync(fp, 'utf8');
      return { ok: true, output: content.slice(0, 64000) };
    }

    if (name === 'write_file') {
      const fp = path.resolve(String(args.path || ''));
      fs.mkdirSync(path.dirname(fp), { recursive: true });
      fs.writeFileSync(fp, String(args.content ?? ''), 'utf8');
      return { ok: true, output: `Wrote ${fp}` };
    }

    if (name === 'list_dir') {
      const dp = path.resolve(String(args.path || process.env.USERPROFILE || '.'));
      if (!fs.existsSync(dp)) return { ok: false, output: `Directory not found: ${dp}` };
      const entries = fs.readdirSync(dp, { withFileTypes: true }).slice(0, 200);
      const lines = entries.map((e) => `${e.isDirectory() ? '[DIR] ' : '[FILE]'} ${e.name}`);
      return { ok: true, output: lines.join('\n') || '(empty directory)' };
    }

    return { ok: false, output: `Unknown tool: ${name}` };
  } catch (err) {
    return { ok: false, output: err.message };
  }
}

module.exports = {
  TOOL_DEFINITIONS,
  AGENT_SYSTEM_INSTRUCTIONS,
  executeTool
};
