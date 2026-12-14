# OmniKey AI Studio

A multi-provider AI desktop studio built with Electron. Bring your own API keys and chat with models from OpenAI, Google Gemini, Anthropic Claude, OpenRouter, and more — all from one app.

## Features

- Multiple AI providers in one desktop app (OpenAI, Gemini, Claude, OpenRouter, ...)
- Use your own API keys — keys are stored locally, never bundled with the app
- Markdown rendering with syntax highlighting
- Agent tools support
- Auto-update support via electron-updater

## Run from source

```bash
npm install
npm start
```

## Build the Windows installer

```bash
npm run build:exe
```

Produces an NSIS installer in `dist/`.

## License

ISC
