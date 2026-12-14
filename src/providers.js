const DEFAULT_PROVIDERS = [
  {
    id: 'openai',
    name: 'OpenAI',
    format: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o', 'gpt-4o-mini', 'o3-mini', 'gpt-4.1', 'gpt-4.1-mini'],
    requiresKey: true
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    format: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    apiKey: '',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
    requiresKey: true
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    format: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    apiKey: '',
    defaultModel: 'claude-sonnet-4-20250514',
    models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219', 'claude-3-5-haiku-20241022'],
    requiresKey: true
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    format: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    defaultModel: 'openai/gpt-4o-mini',
    models: [
      'openai/gpt-4o-mini',
      'anthropic/claude-sonnet-4',
      'google/gemini-2.5-flash',
      'deepseek/deepseek-chat-v3-0324:free'
    ],
    requiresKey: true
  },
  {
    id: 'groq',
    name: 'Groq',
    format: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey: '',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
    requiresKey: true
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    format: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    requiresKey: true
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    format: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    apiKey: '',
    defaultModel: 'llama3.2',
    models: ['llama3.2', 'qwen2.5-coder', 'mistral', 'gemma3'],
    requiresKey: false
  }
];

function stripTrailingSlash(url) {
  return (url || '').trim().replace(/\/+$/, '');
}

function buildTextWithFiles(text, attachments = []) {
  const docFiles = attachments.filter((a) => a.kind === 'text');
  if (docFiles.length === 0) return text || '';
  const blocks = docFiles.map(
    (f) => `<attached_file name="${f.name}">\n${f.textContent || ''}\n</attached_file>`
  );
  return `${blocks.join('\n\n')}${text ? `\n\n${text}` : ''}`;
}

function formatOpenAIMessages(messages, systemPrompt) {
  const out = [];
  if (systemPrompt && systemPrompt.trim()) {
    out.push({ role: 'system', content: systemPrompt.trim() });
  }
  for (const msg of messages) {
    if (msg.role === 'tool') {
      out.push({
        role: 'tool',
        tool_call_id: msg.tool_call_id,
        content: msg.content || ''
      });
      continue;
    }
    if (msg.role === 'assistant' && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
      out.push({
        role: 'assistant',
        content: msg.content || null,
        tool_calls: msg.tool_calls
      });
      continue;
    }
    const images = (msg.attachments || []).filter((a) => a.kind === 'image');
    const combinedText = buildTextWithFiles(msg.content, msg.attachments);
    if (images.length > 0 && msg.role === 'user') {
      const parts = [];
      if (combinedText) {
        parts.push({ type: 'text', text: combinedText });
      }
      for (const img of images) {
        parts.push({
          type: 'image_url',
          image_url: { url: `data:${img.mimeType};base64,${img.base64}` }
        });
      }
      out.push({ role: msg.role, content: parts });
    } else {
      out.push({ role: msg.role, content: combinedText });
    }
  }
  return out;
}

function formatGeminiPayload(messages, systemPrompt, temperature, maxTokens) {
  const contents = [];
  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'model' : 'user';
    const parts = [];
    const combinedText = buildTextWithFiles(msg.content, msg.attachments);
    if (combinedText) {
      parts.push({ text: combinedText });
    }
    const images = (msg.attachments || []).filter((a) => a.kind === 'image');
    for (const img of images) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: img.base64
        }
      });
    }
    if (parts.length > 0) {
      contents.push({ role, parts });
    }
  }

  const body = {
    contents,
    generationConfig: {
      temperature: typeof temperature === 'number' ? temperature : 0.7
    }
  };
  if (typeof maxTokens === 'number' && maxTokens > 0) {
    body.generationConfig.maxOutputTokens = maxTokens;
  }
  if (systemPrompt && systemPrompt.trim()) {
    body.systemInstruction = { parts: [{ text: systemPrompt.trim() }] };
  }
  return body;
}

function formatAnthropicPayload(messages, model, systemPrompt, temperature, maxTokens) {
  const formatted = [];
  for (const msg of messages) {
    if (msg.role !== 'user' && msg.role !== 'assistant') continue;
    const images = (msg.attachments || []).filter((a) => a.kind === 'image');
    const combinedText = buildTextWithFiles(msg.content, msg.attachments);
    if (images.length > 0 && msg.role === 'user') {
      const content = [];
      for (const img of images) {
        content.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mimeType,
            data: img.base64
          }
        });
      }
      if (combinedText) {
        content.push({ type: 'text', text: combinedText });
      }
      formatted.push({ role: msg.role, content });
    } else {
      formatted.push({ role: msg.role, content: combinedText });
    }
  }

  const body = {
    model,
    messages: formatted,
    max_tokens: typeof maxTokens === 'number' && maxTokens > 0 ? maxTokens : 4096,
    temperature: typeof temperature === 'number' ? temperature : 0.7,
    stream: true
  };
  if (systemPrompt && systemPrompt.trim()) {
    body.system = systemPrompt.trim();
  }
  return body;
}

async function readSSEStream(response, onEvent) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(':')) continue;
      if (trimmed.startsWith('data:')) {
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') return;
        onEvent(data);
      }
    }
  }

  if (buffer.trim().startsWith('data:')) {
    const data = buffer.trim().slice(5).trim();
    if (data && data !== '[DONE]') onEvent(data);
  }
}

async function streamChat({ provider, model, messages, systemPrompt, temperature, maxTokens, tools, signal, onChunk }) {
  const baseUrl = stripTrailingSlash(provider.baseUrl);
  const apiKey = (provider.apiKey || '').trim();
  const format = provider.format || 'openai';

  if (provider.requiresKey && !apiKey) {
    throw new Error(`API key is missing for ${provider.name}. Open Providers & Keys to add it.`);
  }
  if (!baseUrl) {
    throw new Error(`Base URL is missing for ${provider.name}.`);
  }

  let customHeaders = {};
  if (provider.customHeaders && typeof provider.customHeaders === 'object') {
    customHeaders = provider.customHeaders;
  }

  if (format === 'openai') {
    const headers = {
      'Content-Type': 'application/json',
      ...customHeaders
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    const body = {
      model,
      messages: formatOpenAIMessages(messages, systemPrompt),
      temperature: typeof temperature === 'number' ? temperature : 0.7,
      stream: true
    };
    if (typeof maxTokens === 'number' && maxTokens > 0) {
      body.max_tokens = maxTokens;
    }
    if (Array.isArray(tools) && tools.length > 0) {
      body.tools = tools;
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${errText || res.statusText}`);
    }

    const toolCallMap = new Map();

    await readSSEStream(res, (raw) => {
      try {
        const parsed = JSON.parse(raw);
        const delta = parsed.choices?.[0]?.delta;
        const reasoning = delta?.reasoning_content || delta?.reasoning || '';
        const text = delta?.content || '';
        if (reasoning) onChunk({ type: 'reasoning', text: reasoning });
        if (text) onChunk({ type: 'text', text });
        if (Array.isArray(delta?.tool_calls)) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index ?? 0;
            if (!toolCallMap.has(idx)) {
              toolCallMap.set(idx, {
                id: tc.id || `call_${idx}_${Date.now()}`,
                type: 'function',
                function: { name: '', arguments: '' }
              });
            }
            const entry = toolCallMap.get(idx);
            if (tc.id) entry.id = tc.id;
            if (tc.function?.name) entry.function.name += tc.function.name;
            if (tc.function?.arguments) entry.function.arguments += tc.function.arguments;
          }
        }
      } catch {
        // Ignore malformed SSE keepalive frames
      }
    });

    if (toolCallMap.size > 0) {
      const toolCalls = Array.from(toolCallMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, v]) => v);
      onChunk({ type: 'tool_calls', toolCalls });
    }
    return;
  }

  if (format === 'gemini') {
    const headers = {
      'Content-Type': 'application/json',
      ...customHeaders
    };
    const url = `${baseUrl}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
    const body = formatGeminiPayload(messages, systemPrompt, temperature, maxTokens);

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${errText || res.statusText}`);
    }

    await readSSEStream(res, (raw) => {
      try {
        const parsed = JSON.parse(raw);
        const parts = parsed.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.thought && part.text) {
            onChunk({ type: 'reasoning', text: part.text });
          } else if (part.text) {
            onChunk({ type: 'text', text: part.text });
          }
        }
      } catch {
        // Ignore malformed chunk
      }
    });
    return;
  }

  if (format === 'anthropic') {
    const headers = {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      ...customHeaders
    };
    const body = formatAnthropicPayload(messages, model, systemPrompt, temperature, maxTokens);

    const res = await fetch(`${baseUrl}/messages`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${errText || res.statusText}`);
    }

    await readSSEStream(res, (raw) => {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.type === 'content_block_delta') {
          if (parsed.delta?.type === 'thinking_delta' && parsed.delta.thinking) {
            onChunk({ type: 'reasoning', text: parsed.delta.thinking });
          } else if (parsed.delta?.type === 'text_delta' && parsed.delta.text) {
            onChunk({ type: 'text', text: parsed.delta.text });
          }
        }
      } catch {
        // Ignore malformed chunk
      }
    });
    return;
  }

  throw new Error(`Unsupported provider format: ${format}`);
}

async function fetchModels(provider) {
  const baseUrl = stripTrailingSlash(provider.baseUrl);
  const apiKey = (provider.apiKey || '').trim();
  const format = provider.format || 'openai';

  if (format === 'gemini') {
    const res = await fetch(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return (data.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''));
  }

  if (format === 'anthropic') {
    const res = await fetch(`${baseUrl}/models`, {
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return (data.data || []).map((m) => m.id);
  }

  const headers = {};
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const res = await fetch(`${baseUrl}/models`, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return (data.data || []).map((m) => m.id).sort();
}

module.exports = {
  DEFAULT_PROVIDERS,
  streamChat,
  fetchModels
};
