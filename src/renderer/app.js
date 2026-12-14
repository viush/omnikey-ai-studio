const DEFAULT_PRESETS = [
  {
    id: 'default',
    name: 'General Assistant',
    temperature: 0.7,
    systemPrompt: 'You are a helpful, accurate, and clear AI assistant.'
  },
  {
    id: 'coder',
    name: 'Coding Expert',
    temperature: 0.2,
    systemPrompt: 'You are a senior software engineer. Provide clean, well-structured, production-ready code and concise explanations.'
  },
  {
    id: 'concise',
    name: 'Concise & Direct',
    temperature: 0.3,
    systemPrompt: 'Be concise, direct, and to the point. Avoid unnecessary filler.'
  },
  {
    id: 'creative',
    name: 'Creative Brainstormer',
    temperature: 1.0,
    systemPrompt: 'You are an imaginative creative partner. Offer original angles, vivid examples, and diverse ideas.'
  }
];

const state = {
  providers: [],
  presets: [],
  chats: [],
  activeChatId: null,
  selectedProviderId: 'openai',
  selectedModel: 'gpt-4o-mini',
  selectedPresetId: 'default',
  temperature: 0.7,
  maxTokens: 0,
  theme: 'dark',
  pendingAttachments: [],
  streamingRequestId: null,
  editingProviderId: null,
  editingPresetId: null,
  localReachable: {},
  agentMode: false,
  autoApproveTools: false,
  pendingToolResolvers: new Map()
};

const els = {
  sidebar: document.getElementById('sidebar'),
  toggleSidebarBtn: document.getElementById('toggle-sidebar-btn'),
  newChatBtn: document.getElementById('new-chat-btn'),
  chatSearch: document.getElementById('chat-search'),
  chatList: document.getElementById('chat-list'),
  keysCountBadge: document.getElementById('keys-count-badge'),
  openProvidersBtn: document.getElementById('open-providers-btn'),
  openPresetsBtn: document.getElementById('open-presets-btn'),
  providerSelect: document.getElementById('provider-select'),
  modelInput: document.getElementById('model-input'),
  modelDatalist: document.getElementById('model-datalist'),
  presetSelect: document.getElementById('preset-select'),
  paramsToggleBtn: document.getElementById('params-toggle-btn'),
  paramsBar: document.getElementById('params-bar'),
  tempDisplay: document.getElementById('temp-display'),
  tempSlider: document.getElementById('temp-slider'),
  tempVal: document.getElementById('temp-val'),
  maxTokensInput: document.getElementById('max-tokens-input'),
  chatSystemPrompt: document.getElementById('chat-system-prompt'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  chatMessages: document.getElementById('chat-messages'),
  emptyState: document.getElementById('empty-state'),
  setupBanner: document.getElementById('setup-banner'),
  bannerAddKeyBtn: document.getElementById('banner-add-key-btn'),
  dropOverlay: document.getElementById('drop-overlay'),
  attachmentStrip: document.getElementById('attachment-strip'),
  attachBtn: document.getElementById('attach-btn'),
  promptInput: document.getElementById('prompt-input'),
  sendBtn: document.getElementById('send-btn'),
  stopBtn: document.getElementById('stop-btn'),
  // Providers modal
  providersModal: document.getElementById('providers-modal'),
  providerList: document.getElementById('provider-list'),
  addCustomProviderBtn: document.getElementById('add-custom-provider-btn'),
  provName: document.getElementById('prov-name'),
  provFormat: document.getElementById('prov-format'),
  provDefaultModel: document.getElementById('prov-default-model'),
  provBaseUrl: document.getElementById('prov-base-url'),
  provApiKey: document.getElementById('prov-api-key'),
  toggleKeyVisBtn: document.getElementById('toggle-key-vis-btn'),
  provModels: document.getElementById('prov-models'),
  fetchModelsBtn: document.getElementById('fetch-models-btn'),
  fetchModelsStatus: document.getElementById('fetch-models-status'),
  provHeaders: document.getElementById('prov-headers'),
  deleteProviderBtn: document.getElementById('delete-provider-btn'),
  saveProviderBtn: document.getElementById('save-provider-btn'),
  // Presets modal
  presetsModal: document.getElementById('presets-modal'),
  presetList: document.getElementById('preset-list'),
  addPresetBtn: document.getElementById('add-preset-btn'),
  presetName: document.getElementById('preset-name'),
  presetTemp: document.getElementById('preset-temp'),
  presetPrompt: document.getElementById('preset-prompt'),
  deletePresetBtn: document.getElementById('delete-preset-btn'),
  savePresetBtn: document.getElementById('save-preset-btn'),
  // Updates
  openUpdatesBtn: document.getElementById('open-updates-btn'),
  appVersionBadge: document.getElementById('app-version-badge'),
  updateBanner: document.getElementById('update-banner'),
  updateBannerText: document.getElementById('update-banner-text'),
  updateInstallBtn: document.getElementById('update-install-btn'),
  updatesModal: document.getElementById('updates-modal'),
  updatesCurrentVersion: document.getElementById('updates-current-version'),
  updateFeedUrl: document.getElementById('update-feed-url'),
  updatesStatusText: document.getElementById('updates-status-text'),
  saveUpdateUrlBtn: document.getElementById('save-update-url-btn'),
  checkUpdatesBtn: document.getElementById('check-updates-btn'),
  modalInstallUpdateBtn: document.getElementById('modal-install-update-btn'),
  // Agent mode
  agentModeBtn: document.getElementById('agent-mode-btn'),
  agentModeLabel: document.getElementById('agent-mode-label'),
  autoRunWrap: document.getElementById('auto-run-wrap'),
  agentAutoApprove: document.getElementById('agent-auto-approve')
};

function configureMarked() {
  if (!window.marked) return;
  const renderer = new window.marked.Renderer();
  renderer.code = ({ text, lang }) => {
    const language = (lang || '').trim();
    const highlighted = window.api.highlightCode(text, language);
    const label = language || 'code';
    return `<div class="code-block-wrap"><div class="code-block-header"><span>${escapeHtml(label)}</span><button class="code-copy-btn" type="button">Copy</button></div><pre><code class="hljs language-${escapeHtml(label)}">${highlighted}</code></pre></div>`;
  };
  window.marked.setOptions({
    renderer,
    breaks: true,
    gfm: true
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMarkdown(md) {
  if (!window.marked) return `<pre>${escapeHtml(md)}</pre>`;
  return window.marked.parse(md || '');
}

async function persistSettings() {
  await window.api.saveData('settings', {
    selectedProviderId: state.selectedProviderId,
    selectedModel: state.selectedModel,
    selectedPresetId: state.selectedPresetId,
    temperature: state.temperature,
    maxTokens: state.maxTokens,
    theme: state.theme,
    agentMode: state.agentMode,
    autoApproveTools: state.autoApproveTools
  });
}

async function persistChats() {
  await window.api.saveData('chats', state.chats);
}

async function persistProviders() {
  await window.api.saveData('providers', state.providers);
}

async function persistPresets() {
  await window.api.saveData('presets', state.presets);
}

function getActiveProvider() {
  return state.providers.find((p) => p.id === state.selectedProviderId) || state.providers[0];
}

function getActiveChat() {
  return state.chats.find((c) => c.id === state.activeChatId) || null;
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  els.themeToggleBtn.textContent = theme === 'dark' ? '🌙' : '☀️';
  const hljsLink = document.getElementById('hljs-theme');
  if (hljsLink) {
    hljsLink.href =
      theme === 'dark'
        ? '../../node_modules/highlight.js/styles/github-dark.min.css'
        : '../../node_modules/highlight.js/styles/github.min.css';
  }
}

function updateAgentModeUI() {
  els.agentModeBtn.classList.toggle('active', state.agentMode);
  els.agentModeLabel.textContent = state.agentMode ? 'ON' : 'OFF';
  els.autoRunWrap.classList.toggle('hidden', !state.agentMode);
  els.agentAutoApprove.checked = state.autoApproveTools;
}

function isProviderConnected(p) {
  if ((p.apiKey || '').trim()) return true;
  if (p.isCustom && (p.baseUrl || '').trim() && !p.requiresKey) return true;
  if (!p.requiresKey && state.localReachable[p.id]) return true;
  return false;
}

async function refreshLocalProviderStatus() {
  const localProvs = state.providers.filter((p) => !p.requiresKey && !p.isCustom);
  await Promise.all(
    localProvs.map(async (p) => {
      state.localReachable[p.id] = await window.api.pingProvider(p.baseUrl);
    })
  );
}

function renderProvidersDropdown() {
  els.providerSelect.innerHTML = '';
  const connected = state.providers.filter(isProviderConnected);

  if (connected.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'No connected providers (add key)';
    els.providerSelect.appendChild(opt);
    els.providerSelect.value = '';
    els.modelDatalist.innerHTML = '';
    updateKeyCountBadge();
    updateSetupBanner();
    return;
  }

  for (const p of connected) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    els.providerSelect.appendChild(opt);
  }

  if (!connected.some((p) => p.id === state.selectedProviderId)) {
    state.selectedProviderId = connected[0].id;
    const prov = getActiveProvider();
    if (prov) {
      els.modelInput.value = prov.defaultModel || (prov.models && prov.models[0]) || '';
      state.selectedModel = els.modelInput.value;
    }
  }

  els.providerSelect.value = state.selectedProviderId;
  renderModelDatalist();
  updateKeyCountBadge();
  updateSetupBanner();
}

function renderModelDatalist() {
  const prov = getActiveProvider();
  els.modelDatalist.innerHTML = '';
  if (!prov) return;
  for (const m of prov.models || []) {
    const opt = document.createElement('option');
    opt.value = m;
    els.modelDatalist.appendChild(opt);
  }
  if (!els.modelInput.value) {
    els.modelInput.value = prov.defaultModel || (prov.models && prov.models[0]) || '';
    state.selectedModel = els.modelInput.value;
  }
}

function updateKeyCountBadge() {
  const configured = state.providers.filter(isProviderConnected).length;
  els.keysCountBadge.textContent = `${configured}/${state.providers.length}`;
}

function updateSetupBanner() {
  const connected = state.providers.filter(isProviderConnected);
  const prov = getActiveProvider();
  const needsKey = connected.length === 0 || (prov && prov.requiresKey && !(prov.apiKey || '').trim());
  els.setupBanner.classList.toggle('hidden', !needsKey);
}

function renderPresetsDropdown() {
  els.presetSelect.innerHTML = '';
  for (const preset of state.presets) {
    const opt = document.createElement('option');
    opt.value = preset.id;
    opt.textContent = `Preset: ${preset.name}`;
    els.presetSelect.appendChild(opt);
  }
  els.presetSelect.value = state.selectedPresetId;
}

function renderChatList() {
  const query = els.chatSearch.value.trim().toLowerCase();
  els.chatList.innerHTML = '';
  const filtered = state.chats.filter((c) => (c.title || 'New Chat').toLowerCase().includes(query));

  for (const chat of filtered) {
    const item = document.createElement('div');
    item.className = `chat-item${chat.id === state.activeChatId ? ' active' : ''}`;
    item.addEventListener('click', () => selectChat(chat.id));

    const title = document.createElement('span');
    title.className = 'chat-item-title';
    title.textContent = chat.title || 'New Chat';

    const del = document.createElement('button');
    del.className = 'chat-item-del';
    del.textContent = '✕';
    del.title = 'Delete chat';
    del.addEventListener('click', async (e) => {
      e.stopPropagation();
      state.chats = state.chats.filter((c) => c.id !== chat.id);
      if (state.activeChatId === chat.id) {
        state.activeChatId = state.chats[0]?.id || null;
      }
      await persistChats();
      renderChatList();
      renderMessages();
    });

    item.appendChild(title);
    item.appendChild(del);
    els.chatList.appendChild(item);
  }
}

function renderMessages() {
  const chat = getActiveChat();
  const existing = els.chatMessages.querySelectorAll('.message');
  existing.forEach((n) => n.remove());

  if (!chat || chat.messages.length === 0) {
    els.emptyState.classList.remove('hidden');
    els.chatSystemPrompt.value = chat?.systemPrompt || '';
    updateSetupBanner();
    return;
  }

  els.emptyState.classList.add('hidden');
  els.chatSystemPrompt.value = chat.systemPrompt || '';

  chat.messages.forEach((msg, idx) => {
    if (msg.hiddenFromUI) return;
    const card = createMessageElement(msg, idx);
    els.chatMessages.appendChild(card);
  });

  scrollToBottom();
}

function createMessageElement(msg, idx) {
  const div = document.createElement('div');
  div.className = `message ${msg.role}`;
  div.dataset.msgId = msg.id;

  const buildAttachments = () => {
    if (!msg.attachments || msg.attachments.length === 0) return null;
    const attWrap = document.createElement('div');
    attWrap.className = 'message-attachments';
    for (const att of msg.attachments) {
      if (att.kind === 'image') {
        const img = document.createElement('img');
        img.className = 'att-thumb';
        img.src = `data:${att.mimeType};base64,${att.base64}`;
        img.alt = att.name;
        attWrap.appendChild(img);
      } else {
        const chip = document.createElement('span');
        chip.className = 'att-chip';
        chip.textContent = `📄 ${att.name}`;
        attWrap.appendChild(chip);
      }
    }
    return attWrap;
  };

  const buildActions = () => {
    const actions = document.createElement('div');
    actions.className = 'message-actions';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'msg-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(msg.content || '');
      copyBtn.textContent = 'Copied!';
      setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
    });
    actions.appendChild(copyBtn);

    if (msg.role === 'assistant' && !state.streamingRequestId) {
      const regenBtn = document.createElement('button');
      regenBtn.className = 'msg-btn';
      regenBtn.textContent = 'Regenerate';
      regenBtn.addEventListener('click', () => regenerateFrom(idx));
      actions.appendChild(regenBtn);
    }
    return actions;
  };

  if (msg.role === 'user') {
    const bubble = document.createElement('div');
    bubble.className = 'user-bubble';
    const att = buildAttachments();
    if (att) bubble.appendChild(att);

    const body = document.createElement('div');
    body.className = 'message-body';
    body.innerHTML = `<p>${escapeHtml(msg.content).replace(/\n/g, '<br>')}</p>`;
    bubble.appendChild(body);

    div.appendChild(bubble);
    div.appendChild(buildActions());
    return div;
  }

  // Assistant: clean borderless Antigravity/Gemini-style layout
  const head = document.createElement('div');
  head.className = 'assistant-head';
  const avatar = document.createElement('span');
  avatar.className = 'ai-avatar';
  avatar.textContent = '✦';
  const modelTag = document.createElement('span');
  modelTag.className = 'model-tag';
  modelTag.textContent = msg.model || 'Assistant';
  head.appendChild(avatar);
  head.appendChild(modelTag);
  div.appendChild(head);

  const contentWrap = document.createElement('div');
  contentWrap.className = 'assistant-content';

  if (msg.reasoning) {
    const details = document.createElement('details');
    details.className = 'reasoning-box';
    const summary = document.createElement('summary');
    summary.textContent = 'Thought process';
    const pre = document.createElement('pre');
    pre.textContent = msg.reasoning;
    details.appendChild(summary);
    details.appendChild(pre);
    contentWrap.appendChild(details);
  }

  const body = document.createElement('div');
  body.className = 'message-body';
  body.innerHTML = renderMarkdown(msg.content || (msg.streaming ? '▌' : ''));
  contentWrap.appendChild(body);

  if (Array.isArray(msg.toolSteps) && msg.toolSteps.length > 0) {
    const cards = document.createElement('div');
    cards.className = 'tool-cards';
    for (const step of msg.toolSteps) {
      cards.appendChild(createToolCardElement(step));
    }
    contentWrap.appendChild(cards);
  }

  if (msg.error) {
    const errDiv = document.createElement('div');
    errDiv.className = 'error-text';
    errDiv.textContent = msg.error;
    contentWrap.appendChild(errDiv);
  }

  contentWrap.appendChild(buildActions());
  div.appendChild(contentWrap);
  return div;
}

function createToolCardElement(step) {
  const card = document.createElement('div');
  card.className = 'tool-card';

  const head = document.createElement('div');
  head.className = 'tool-card-head';
  const title = document.createElement('span');
  title.className = 'tool-card-title';
  title.textContent = `🛠️ ${step.name}`;
  const status = document.createElement('span');
  status.className = `tool-card-status ${step.status}`;
  status.textContent =
    step.status === 'pending'
      ? 'Needs approval'
      : step.status === 'running'
        ? 'Running...'
        : step.status === 'done'
          ? 'Completed'
          : step.status === 'denied'
            ? 'Denied'
            : 'Failed';
  head.appendChild(title);
  head.appendChild(status);
  card.appendChild(head);

  const body = document.createElement('div');
  body.className = 'tool-card-body';

  const preview = document.createElement('pre');
  preview.className = 'tool-card-cmd';
  if (step.name === 'run_command') {
    preview.textContent = step.args?.command || '';
  } else if (step.name === 'write_file') {
    preview.textContent = `Write: ${step.args?.path || ''}`;
  } else {
    preview.textContent = step.args?.path || JSON.stringify(step.args || {});
  }
  body.appendChild(preview);

  if (step.status === 'pending') {
    const actions = document.createElement('div');
    actions.className = 'tool-card-actions';
    const approveBtn = document.createElement('button');
    approveBtn.className = 'btn btn-primary btn-sm';
    approveBtn.textContent = 'Approve & Run';
    approveBtn.addEventListener('click', () => {
      const resolver = state.pendingToolResolvers.get(step.id);
      if (resolver) resolver(true);
    });
    const denyBtn = document.createElement('button');
    denyBtn.className = 'btn btn-danger btn-sm';
    denyBtn.textContent = 'Deny';
    denyBtn.addEventListener('click', () => {
      const resolver = state.pendingToolResolvers.get(step.id);
      if (resolver) resolver(false);
    });
    actions.appendChild(approveBtn);
    actions.appendChild(denyBtn);
    body.appendChild(actions);
  }

  if (step.output) {
    const details = document.createElement('details');
    details.className = 'tool-card-output';
    if (step.status === 'failed') details.open = true;
    const sum = document.createElement('summary');
    sum.textContent = 'Output';
    const pre = document.createElement('pre');
    pre.textContent = step.output;
    details.appendChild(sum);
    details.appendChild(pre);
    body.appendChild(details);
  }

  card.appendChild(body);
  return card;
}

function updateStreamingMessageDOM(msg) {
  const el = els.chatMessages.querySelector(`[data-msg-id="${msg.id}"]`);
  if (!el) return;
  const contentWrap = el.querySelector('.assistant-content') || el;
  if (msg.reasoning) {
    let details = contentWrap.querySelector('.reasoning-box');
    if (!details) {
      details = document.createElement('details');
      details.className = 'reasoning-box';
      details.innerHTML = '<summary>Thought process</summary><pre></pre>';
      contentWrap.insertBefore(details, contentWrap.querySelector('.message-body'));
    }
    details.querySelector('pre').textContent = msg.reasoning;
  }
  const body = contentWrap.querySelector('.message-body');
  if (body) {
    body.innerHTML = renderMarkdown((msg.content || '') + (msg.streaming ? ' ▌' : ''));
  }
  scrollToBottom();
}

function scrollToBottom() {
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
}

function createNewChat() {
  const chat = {
    id: `chat-${Date.now()}`,
    title: 'New Chat',
    createdAt: Date.now(),
    systemPrompt: '',
    messages: []
  };
  state.chats.unshift(chat);
  state.activeChatId = chat.id;
  persistChats();
  renderChatList();
  renderMessages();
  els.promptInput.focus();
}

function selectChat(chatId) {
  state.activeChatId = chatId;
  renderChatList();
  renderMessages();
}

function renderAttachments() {
  if (state.pendingAttachments.length === 0) {
    els.attachmentStrip.classList.add('hidden');
    els.attachmentStrip.innerHTML = '';
    return;
  }
  els.attachmentStrip.classList.remove('hidden');
  els.attachmentStrip.innerHTML = '';
  state.pendingAttachments.forEach((att, idx) => {
    const chip = document.createElement('div');
    chip.className = 'att-chip';
    chip.textContent = att.kind === 'image' ? `🖼️ ${att.name}` : `📄 ${att.name}`;
    const rm = document.createElement('button');
    rm.className = 'msg-btn';
    rm.textContent = '✕';
    rm.addEventListener('click', () => {
      state.pendingAttachments.splice(idx, 1);
      renderAttachments();
    });
    chip.appendChild(rm);
    els.attachmentStrip.appendChild(chip);
  });
}

function setStreamingUI(isStreaming) {
  els.sendBtn.classList.toggle('hidden', isStreaming);
  els.stopBtn.classList.toggle('hidden', !isStreaming);
  els.promptInput.disabled = isStreaming;
}

function getEffectiveSystemPrompt(chat) {
  if (chat?.systemPrompt && chat.systemPrompt.trim()) {
    return chat.systemPrompt.trim();
  }
  const preset = state.presets.find((p) => p.id === state.selectedPresetId);
  return preset?.systemPrompt || '';
}

async function sendMessage() {
  if (state.streamingRequestId) return;
  const text = els.promptInput.value.trim();
  if (!text && state.pendingAttachments.length === 0) return;

  const provider = getActiveProvider();
  if (!provider) return;

  if (provider.requiresKey && !(provider.apiKey || '').trim()) {
    openProvidersModal(provider.id);
    return;
  }

  let chat = getActiveChat();
  if (!chat) {
    createNewChat();
    chat = getActiveChat();
  }

  const userMsg = {
    id: `msg-${Date.now()}-u`,
    role: 'user',
    content: text,
    attachments: [...state.pendingAttachments]
  };

  if (chat.messages.length === 0 && text) {
    chat.title = text.slice(0, 42) + (text.length > 42 ? '…' : '');
  }

  chat.messages.push(userMsg);
  els.promptInput.value = '';
  els.promptInput.style.height = 'auto';
  state.pendingAttachments = [];
  renderAttachments();
  renderChatList();

  await runAssistantTurn(chat);
}

async function regenerateFrom(assistantIdx) {
  if (state.streamingRequestId) return;
  const chat = getActiveChat();
  if (!chat) return;
  chat.messages = chat.messages.slice(0, assistantIdx);
  await runAssistantTurn(chat);
}

async function runAssistantTurn(chat, agentStep = 0) {
  const provider = getActiveProvider();
  const model = els.modelInput.value.trim() || provider.defaultModel;

  const assistantMsg = {
    id: `msg-${Date.now()}-a`,
    role: 'assistant',
    model: `${provider.name} · ${model}`,
    content: '',
    reasoning: '',
    streaming: true,
    agentStep
  };

  const historyForApi = chat.messages.map((m) => {
    const item = {
      role: m.role,
      content: m.content,
      attachments: m.attachments || []
    };
    if (m.tool_calls) item.tool_calls = m.tool_calls;
    if (m.tool_call_id) item.tool_call_id = m.tool_call_id;
    return item;
  });

  chat.messages.push(assistantMsg);
  renderMessages();

  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  state.streamingRequestId = requestId;
  setStreamingUI(true);

  await window.api.startStream({
    requestId,
    provider,
    model,
    messages: historyForApi,
    systemPrompt: getEffectiveSystemPrompt(chat),
    temperature: Number(state.temperature),
    maxTokens: Number(state.maxTokens) || 0,
    agentMode: state.agentMode
  });
}

function parseTextToolCalls(text) {
  const calls = [];
  const regex = /<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/g;
  let match;
  let idx = 0;
  while ((match = regex.exec(text || '')) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed && parsed.tool) {
        calls.push({
          id: `text_call_${Date.now()}_${idx++}`,
          name: parsed.tool,
          args: parsed.args || {},
          fromText: true
        });
      }
    } catch {
      // Ignore malformed JSON tool call
    }
  }
  return calls;
}

function waitForToolApproval(stepId) {
  return new Promise((resolve) => {
    state.pendingToolResolvers.set(stepId, (approved) => {
      state.pendingToolResolvers.delete(stepId);
      resolve(approved);
    });
  });
}

// Stream listeners
window.api.onStreamChunk(({ requestId, type, text, toolCalls }) => {
  if (requestId !== state.streamingRequestId) return;
  const chat = getActiveChat();
  if (!chat) return;
  const msg = chat.messages[chat.messages.length - 1];
  if (!msg) return;

  if (type === 'reasoning') {
    msg.reasoning = (msg.reasoning || '') + text;
    updateStreamingMessageDOM(msg);
  } else if (type === 'tool_calls') {
    msg.tool_calls = toolCalls;
  } else {
    msg.content = (msg.content || '') + text;
    updateStreamingMessageDOM(msg);
  }
});

window.api.onStreamDone(async ({ requestId }) => {
  if (requestId !== state.streamingRequestId) return;
  const chat = getActiveChat();
  state.streamingRequestId = null;
  setStreamingUI(false);

  if (!chat) return;
  const msg = chat.messages[chat.messages.length - 1];
  if (!msg) return;
  msg.streaming = false;

  // Check for native tool_calls or <tool_call> fallback when Agent Mode is ON
  let requestedCalls = [];
  if (state.agentMode && (msg.agentStep || 0) < 12) {
    if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
      requestedCalls = msg.tool_calls.map((tc) => {
        let args = {};
        try {
          args = JSON.parse(tc.function?.arguments || '{}');
        } catch {}
        return {
          id: tc.id,
          name: tc.function?.name,
          args,
          fromText: false
        };
      });
    } else {
      requestedCalls = parseTextToolCalls(msg.content);
    }
  }

  if (requestedCalls.length === 0) {
    await persistChats();
    renderMessages();
    return;
  }

  msg.toolSteps = requestedCalls.map((c) => ({
    id: c.id,
    name: c.name,
    args: c.args,
    fromText: c.fromText,
    status: state.autoApproveTools ? 'running' : 'pending',
    output: ''
  }));
  renderMessages();

  const textResults = [];
  for (const step of msg.toolSteps) {
    let approved = state.autoApproveTools;
    if (!approved) {
      approved = await waitForToolApproval(step.id);
    }

    if (!approved) {
      step.status = 'denied';
      step.output = 'User denied this action.';
    } else {
      step.status = 'running';
      renderMessages();
      const res = await window.api.executeTool(step.name, step.args);
      step.status = res.ok ? 'done' : 'failed';
      step.output = res.output;
    }

    if (step.fromText) {
      textResults.push(`<tool_result tool="${step.name}" status="${step.status}">\n${step.output}\n</tool_result>`);
    } else {
      chat.messages.push({
        id: `msg-${Date.now()}-t-${Math.random().toString(36).slice(2, 5)}`,
        role: 'tool',
        tool_call_id: step.id,
        content: step.output,
        hiddenFromUI: true
      });
    }
    renderMessages();
  }

  if (textResults.length > 0) {
    chat.messages.push({
      id: `msg-${Date.now()}-tr`,
      role: 'user',
      content: textResults.join('\n\n'),
      hiddenFromUI: true
    });
  }

  await persistChats();
  await runAssistantTurn(chat, (msg.agentStep || 0) + 1);
});

window.api.onStreamError(async ({ requestId, error }) => {
  if (requestId !== state.streamingRequestId) return;
  const chat = getActiveChat();
  if (chat) {
    const msg = chat.messages[chat.messages.length - 1];
    if (msg) {
      msg.streaming = false;
      msg.error = error;
    }
  }
  state.streamingRequestId = null;
  setStreamingUI(false);
  await persistChats();
  renderMessages();
});

// Providers Modal
function openProvidersModal(focusId) {
  state.editingProviderId = focusId || state.selectedProviderId || state.providers[0]?.id;
  renderProviderModalList();
  loadProviderIntoForm(state.editingProviderId);
  els.providersModal.classList.remove('hidden');
}

function renderProviderModalList() {
  els.providerList.innerHTML = '';
  for (const p of state.providers) {
    const item = document.createElement('div');
    item.className = `prov-item${p.id === state.editingProviderId ? ' active' : ''}`;
    item.addEventListener('click', () => {
      state.editingProviderId = p.id;
      renderProviderModalList();
      loadProviderIntoForm(p.id);
    });
    const name = document.createElement('span');
    name.textContent = p.name;
    const dot = document.createElement('span');
    const ready = !p.requiresKey || Boolean((p.apiKey || '').trim());
    dot.className = `key-dot${ready ? ' ready' : ''}`;
    item.appendChild(name);
    item.appendChild(dot);
    els.providerList.appendChild(item);
  }
}

function loadProviderIntoForm(id) {
  const p = state.providers.find((x) => x.id === id);
  if (!p) return;
  els.provName.value = p.name || '';
  els.provFormat.value = p.format || 'openai';
  els.provDefaultModel.value = p.defaultModel || '';
  els.provBaseUrl.value = p.baseUrl || '';
  els.provApiKey.value = p.apiKey || '';
  els.provApiKey.type = 'password';
  els.toggleKeyVisBtn.textContent = 'Show';
  els.provModels.value = (p.models || []).join(', ');
  els.provHeaders.value = p.customHeaders ? JSON.stringify(p.customHeaders) : '';
  els.fetchModelsStatus.textContent = '';
  els.deleteProviderBtn.classList.toggle('hidden', !p.isCustom);
}

// Presets Modal
function openPresetsModal() {
  state.editingPresetId = state.selectedPresetId || state.presets[0]?.id;
  renderPresetModalList();
  loadPresetIntoForm(state.editingPresetId);
  els.presetsModal.classList.remove('hidden');
}

function renderPresetModalList() {
  els.presetList.innerHTML = '';
  for (const p of state.presets) {
    const item = document.createElement('div');
    item.className = `prov-item${p.id === state.editingPresetId ? ' active' : ''}`;
    item.textContent = p.name;
    item.addEventListener('click', () => {
      state.editingPresetId = p.id;
      renderPresetModalList();
      loadPresetIntoForm(p.id);
    });
    els.presetList.appendChild(item);
  }
}

function loadPresetIntoForm(id) {
  const p = state.presets.find((x) => x.id === id);
  if (!p) return;
  els.presetName.value = p.name || '';
  els.presetTemp.value = p.temperature ?? 0.7;
  els.presetPrompt.value = p.systemPrompt || '';
  els.deletePresetBtn.classList.toggle('hidden', state.presets.length <= 1);
}

// File / Drag-Drop / Clipboard Attachments
function readBrowserFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    if (file.type.startsWith('image/')) {
      reader.onload = () => {
        const base64 = String(reader.result).split(',')[1] || '';
        resolve({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          kind: 'image',
          name: file.name || 'pasted-image.png',
          mimeType: file.type,
          base64
        });
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        resolve({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          kind: 'text',
          name: file.name,
          textContent: String(reader.result).slice(0, 120000)
        });
      };
      reader.readAsText(file);
    }
  });
}

function bindEvents() {
  els.toggleSidebarBtn.addEventListener('click', () => {
    els.sidebar.classList.toggle('collapsed');
  });

  els.newChatBtn.addEventListener('click', createNewChat);
  els.chatSearch.addEventListener('input', renderChatList);

  els.providerSelect.addEventListener('change', () => {
    if (!els.providerSelect.value) {
      openProvidersModal();
      return;
    }
    state.selectedProviderId = els.providerSelect.value;
    const prov = getActiveProvider();
    if (prov) {
      els.modelInput.value = prov.defaultModel || (prov.models && prov.models[0]) || '';
      state.selectedModel = els.modelInput.value;
    }
    renderModelDatalist();
    updateSetupBanner();
    persistSettings();
  });

  els.modelInput.addEventListener('input', () => {
    state.selectedModel = els.modelInput.value.trim();
    persistSettings();
  });

  els.presetSelect.addEventListener('change', () => {
    state.selectedPresetId = els.presetSelect.value;
    const preset = state.presets.find((p) => p.id === state.selectedPresetId);
    if (preset && typeof preset.temperature === 'number') {
      state.temperature = preset.temperature;
      els.tempSlider.value = preset.temperature;
      els.tempVal.textContent = preset.temperature;
      els.tempDisplay.textContent = preset.temperature;
    }
    persistSettings();
  });

  els.paramsToggleBtn.addEventListener('click', () => {
    els.paramsBar.classList.toggle('hidden');
  });

  els.tempSlider.addEventListener('input', () => {
    state.temperature = parseFloat(els.tempSlider.value);
    els.tempVal.textContent = state.temperature;
    els.tempDisplay.textContent = state.temperature;
    persistSettings();
  });

  els.maxTokensInput.addEventListener('change', () => {
    state.maxTokens = parseInt(els.maxTokensInput.value, 10) || 0;
    persistSettings();
  });

  els.chatSystemPrompt.addEventListener('input', () => {
    const chat = getActiveChat();
    if (chat) {
      chat.systemPrompt = els.chatSystemPrompt.value;
      persistChats();
    }
  });

  els.themeToggleBtn.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    persistSettings();
  });

  els.sendBtn.addEventListener('click', sendMessage);
  els.stopBtn.addEventListener('click', () => {
    if (state.streamingRequestId) {
      window.api.abortStream(state.streamingRequestId);
    }
  });

  els.promptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  els.promptInput.addEventListener('input', () => {
    els.promptInput.style.height = 'auto';
    els.promptInput.style.height = `${Math.min(els.promptInput.scrollHeight, 180)}px`;
  });

  els.promptInput.addEventListener('paste', async (e) => {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          const att = await readBrowserFile(file);
          state.pendingAttachments.push(att);
          renderAttachments();
        }
      }
    }
  });

  els.attachBtn.addEventListener('click', async () => {
    const files = await window.api.openFiles();
    for (const f of files) {
      if (!f.error) state.pendingAttachments.push(f);
    }
    renderAttachments();
  });

  // Drag & drop
  let dragCounter = 0;
  document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    els.dropOverlay.classList.remove('hidden');
  });
  document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter <= 0) {
      dragCounter = 0;
      els.dropOverlay.classList.add('hidden');
    }
  });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    els.dropOverlay.classList.add('hidden');
    const files = Array.from(e.dataTransfer?.files || []);
    for (const f of files) {
      if (f.size <= 15 * 1024 * 1024) {
        const att = await readBrowserFile(f);
        state.pendingAttachments.push(att);
      }
    }
    renderAttachments();
  });

  // Copy code block delegation
  els.chatMessages.addEventListener('click', (e) => {
    if (e.target.classList.contains('code-copy-btn')) {
      const wrap = e.target.closest('.code-block-wrap');
      const code = wrap?.querySelector('code')?.innerText || '';
      navigator.clipboard.writeText(code);
      e.target.textContent = 'Copied!';
      setTimeout(() => (e.target.textContent = 'Copy'), 1200);
    }
  });

  // Starter cards
  document.querySelectorAll('.starter-card').forEach((card) => {
    card.addEventListener('click', () => {
      els.promptInput.value = card.dataset.prompt || '';
      els.promptInput.focus();
    });
  });

  // Modals
  els.openProvidersBtn.addEventListener('click', () => openProvidersModal());
  els.bannerAddKeyBtn.addEventListener('click', () => openProvidersModal());
  els.openPresetsBtn.addEventListener('click', openPresetsModal);

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close).classList.add('hidden');
    });
  });

  els.toggleKeyVisBtn.addEventListener('click', () => {
    const isPass = els.provApiKey.type === 'password';
    els.provApiKey.type = isPass ? 'text' : 'password';
    els.toggleKeyVisBtn.textContent = isPass ? 'Hide' : 'Show';
  });

  els.addCustomProviderBtn.addEventListener('click', async () => {
    const custom = {
      id: `custom-${Date.now()}`,
      name: 'Custom AI Platform',
      format: 'openai',
      baseUrl: 'https://api.example.com/v1',
      apiKey: '',
      defaultModel: 'my-model',
      models: ['my-model'],
      requiresKey: false,
      isCustom: true
    };
    state.providers.push(custom);
    state.editingProviderId = custom.id;
    await persistProviders();
    renderProvidersDropdown();
    renderProviderModalList();
    loadProviderIntoForm(custom.id);
  });

  els.saveProviderBtn.addEventListener('click', async () => {
    const idx = state.providers.findIndex((p) => p.id === state.editingProviderId);
    if (idx === -1) return;
    let customHeaders = undefined;
    const rawHeaders = els.provHeaders.value.trim();
    if (rawHeaders) {
      try {
        customHeaders = JSON.parse(rawHeaders);
      } catch {
        els.fetchModelsStatus.textContent = 'Invalid JSON in Custom Headers.';
        return;
      }
    }

    const models = els.provModels.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    state.providers[idx] = {
      ...state.providers[idx],
      name: els.provName.value.trim() || 'Unnamed Provider',
      format: els.provFormat.value,
      defaultModel: els.provDefaultModel.value.trim() || models[0] || '',
      baseUrl: els.provBaseUrl.value.trim(),
      apiKey: els.provApiKey.value.trim(),
      models: models.length ? models : [els.provDefaultModel.value.trim()].filter(Boolean),
      customHeaders
    };

    await persistProviders();
    renderProvidersDropdown();
    renderProviderModalList();
    if (state.selectedProviderId === state.providers[idx].id) {
      els.modelInput.value = state.providers[idx].defaultModel;
      state.selectedModel = els.modelInput.value;
    }
    els.fetchModelsStatus.textContent = 'Saved!';
  });

  els.deleteProviderBtn.addEventListener('click', async () => {
    state.providers = state.providers.filter((p) => p.id !== state.editingProviderId);
    if (state.selectedProviderId === state.editingProviderId) {
      state.selectedProviderId = state.providers[0]?.id || '';
    }
    state.editingProviderId = state.providers[0]?.id || null;
    await persistProviders();
    renderProvidersDropdown();
    renderProviderModalList();
    if (state.editingProviderId) loadProviderIntoForm(state.editingProviderId);
  });

  els.fetchModelsBtn.addEventListener('click', async () => {
    els.fetchModelsStatus.textContent = 'Fetching models...';
    const tempProv = {
      format: els.provFormat.value,
      baseUrl: els.provBaseUrl.value.trim(),
      apiKey: els.provApiKey.value.trim()
    };
    const res = await window.api.fetchModels(tempProv);
    if (res.ok && res.models.length > 0) {
      els.provModels.value = res.models.join(', ');
      if (!els.provDefaultModel.value.trim()) {
        els.provDefaultModel.value = res.models[0];
      }
      els.fetchModelsStatus.textContent = `Loaded ${res.models.length} models.`;
    } else {
      els.fetchModelsStatus.textContent = res.error || 'No models returned.';
    }
  });

  // Presets modal events
  els.addPresetBtn.addEventListener('click', async () => {
    const preset = {
      id: `preset-${Date.now()}`,
      name: 'New Preset',
      temperature: 0.7,
      systemPrompt: 'You are a helpful AI assistant.'
    };
    state.presets.push(preset);
    state.editingPresetId = preset.id;
    await persistPresets();
    renderPresetsDropdown();
    renderPresetModalList();
    loadPresetIntoForm(preset.id);
  });

  els.savePresetBtn.addEventListener('click', async () => {
    const idx = state.presets.findIndex((p) => p.id === state.editingPresetId);
    if (idx === -1) return;
    state.presets[idx] = {
      ...state.presets[idx],
      name: els.presetName.value.trim() || 'Untitled Preset',
      temperature: Math.max(0, Math.min(2, parseFloat(els.presetTemp.value) || 0.7)),
      systemPrompt: els.presetPrompt.value
    };
    await persistPresets();
    renderPresetsDropdown();
    renderPresetModalList();
  });

  els.deletePresetBtn.addEventListener('click', async () => {
    if (state.presets.length <= 1) return;
    state.presets = state.presets.filter((p) => p.id !== state.editingPresetId);
    if (state.selectedPresetId === state.editingPresetId) {
      state.selectedPresetId = state.presets[0].id;
    }
    state.editingPresetId = state.presets[0].id;
    await persistPresets();
    renderPresetsDropdown();
    renderPresetModalList();
    loadPresetIntoForm(state.editingPresetId);
  });

  // Agent Mode toggles
  els.agentModeBtn.addEventListener('click', () => {
    state.agentMode = !state.agentMode;
    updateAgentModeUI();
    persistSettings();
  });

  els.agentAutoApprove.addEventListener('change', () => {
    state.autoApproveTools = els.agentAutoApprove.checked;
    persistSettings();
  });

  // Keyboard shortcut Ctrl+N for new chat
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      createNewChat();
    }
  });

  // Updates modal & actions
  els.openUpdatesBtn.addEventListener('click', async () => {
    els.updateFeedUrl.value = await window.api.getUpdateUrl();
    els.updatesModal.classList.remove('hidden');
  });

  els.saveUpdateUrlBtn.addEventListener('click', async () => {
    await window.api.setUpdateUrl(els.updateFeedUrl.value);
    els.updatesStatusText.textContent = 'Update URL saved.';
  });

  els.checkUpdatesBtn.addEventListener('click', async () => {
    els.updatesStatusText.textContent = 'Checking for updates...';
    await window.api.checkForUpdates();
  });

  els.updateInstallBtn.addEventListener('click', () => window.api.installUpdate());
  els.modalInstallUpdateBtn.addEventListener('click', () => window.api.installUpdate());

  window.api.onUpdaterStatus((payload) => {
    const { status, version, percent, message } = payload;
    if (status === 'checking') {
      els.updatesStatusText.textContent = 'Checking for updates...';
    } else if (status === 'available') {
      els.updatesStatusText.textContent = `Update v${version} found. Downloading...`;
      els.updateBannerText.textContent = `Downloading update v${version}...`;
      els.updateBanner.classList.remove('hidden');
    } else if (status === 'progress') {
      els.updatesStatusText.textContent = `Downloading update: ${percent}%`;
      els.updateBannerText.textContent = `Downloading update: ${percent}%`;
    } else if (status === 'downloaded') {
      els.updatesStatusText.textContent = `Update v${version} downloaded and ready to install.`;
      els.updateBannerText.textContent = `Update v${version} is ready!`;
      els.updateBanner.classList.remove('hidden');
      els.updateInstallBtn.classList.remove('hidden');
      els.modalInstallUpdateBtn.classList.remove('hidden');
    } else if (status === 'not-available') {
      els.updatesStatusText.textContent = `You are on the latest version (v${version}).`;
    } else if (status === 'dev') {
      els.updatesStatusText.textContent = message;
    } else if (status === 'error') {
      els.updatesStatusText.textContent = `Update error: ${message}`;
    }
  });
}

async function init() {
  configureMarked();
  const defaults = await window.api.getDefaultProviders();
  const savedProviders = await window.api.loadData('providers', null);
  state.providers = Array.isArray(savedProviders) && savedProviders.length ? savedProviders : defaults;

  const savedPresets = await window.api.loadData('presets', null);
  state.presets = Array.isArray(savedPresets) && savedPresets.length ? savedPresets : DEFAULT_PRESETS;

  const savedChats = await window.api.loadData('chats', []);
  state.chats = Array.isArray(savedChats) ? savedChats : [];
  state.activeChatId = state.chats[0]?.id || null;

  const settings = await window.api.loadData('settings', {});
  state.selectedProviderId = settings.selectedProviderId || state.providers[0].id;
  state.selectedModel = settings.selectedModel || '';
  state.selectedPresetId = settings.selectedPresetId || state.presets[0].id;
  state.temperature = typeof settings.temperature === 'number' ? settings.temperature : 0.7;
  state.maxTokens = settings.maxTokens || 0;
  state.agentMode = Boolean(settings.agentMode);
  state.autoApproveTools = Boolean(settings.autoApproveTools);
  applyTheme(settings.theme || 'dark');
  updateAgentModeUI();

  els.tempSlider.value = state.temperature;
  els.tempVal.textContent = state.temperature;
  els.tempDisplay.textContent = state.temperature;
  els.maxTokensInput.value = state.maxTokens;
  if (state.selectedModel) els.modelInput.value = state.selectedModel;

  renderProvidersDropdown();
  renderPresetsDropdown();
  renderChatList();
  renderMessages();
  bindEvents();

  refreshLocalProviderStatus().then(() => {
    renderProvidersDropdown();
  });

  const ver = await window.api.getAppVersion();
  els.appVersionBadge.textContent = `v${ver}`;
  els.updatesCurrentVersion.textContent = `v${ver}`;
}

init();
