const elForm = document.getElementById('runForm');
const elSystem = document.getElementById('system');
const elModel = document.getElementById('model');
const elK = document.getElementById('k');
const elKLabel = document.getElementById('kLabel');
const elInput = document.getElementById('input');
const elInputLabel = document.getElementById('inputLabel');
const elRunBtn = document.getElementById('runBtn');
const elClearBtn = document.getElementById('clearBtn');
const elStatus = document.getElementById('status');
const elOutput = document.getElementById('output');
const elFeatureTitle = document.getElementById('featureTitle');
const elFeatureDesc = document.getElementById('featureDesc');
const elHelpTitle = document.getElementById('helpTitle');
const elHelpText = document.getElementById('helpText');
const elHints = document.getElementById('hints');
const elExamples = document.getElementById('examples');
const elHistory = document.getElementById('history');
const elClearHistoryBtn = document.getElementById('clearHistoryBtn');
const elInspectPanel = document.getElementById('inspectPanel');
const elInspectN = document.getElementById('inspectN');
const elInspectRefreshBtn = document.getElementById('inspectRefreshBtn');
const elInspectOutput = document.getElementById('inspectOutput');

const STORAGE_KEY = 'dspy_playground_history_v1';

const FEATURES = {
  qa: {
    title: 'Basic Q&A',
    desc: 'A minimal dspy.Predict example: question → answer.',
    helpTitle: 'What is it?',
    helpText:
      'This is the simplest DSPy pattern: you define an input/output signature and let DSPy handle prompting + parsing. Use it for direct question answering or simple transformations.',
    hints: [
      'Ask one clear question at a time.',
      'Add a System instruction when you need a specific style or constraints.',
      'If you see bad answers, try making the question more specific or switch models.',
    ],
    examples: [
      { label: 'Explain DSPy', input: 'What is DSPy in one paragraph?', system: 'Be concise.' },
      { label: 'Define RAG', input: 'What is Retrieval Augmented Generation (RAG)?', system: 'Answer in bullets.' },
    ],
    endpoint: '/api/qa',
    inputLabel: 'Question',
    method: 'POST',
  },
  cot: {
    title: 'Chain of Thought',
    desc: 'dspy.ChainOfThought: question → (reasoning, answer).',
    helpTitle: 'What is it?',
    helpText:
      'Chain-of-Thought (CoT) encourages the model to show intermediate reasoning before producing the final answer. In DSPy, this is a module (`dspy.ChainOfThought`) with a signature.',
    hints: [
      'Great for math/logic questions.',
      'If reasoning is too long, add a System instruction like “keep reasoning short”.',
    ],
    examples: [
      { label: 'Dice probability', input: 'Two dice are tossed. What is the probability the sum equals 2?', system: 'Show short reasoning then final answer.' },
      { label: 'Logic', input: 'If all bloops are razzies and some razzies are lazzies, can some bloops be lazzies?', system: 'Explain reasoning step by step.' },
    ],
    endpoint: '/api/cot',
    inputLabel: 'Question',
    method: 'POST',
  },
  typed: {
    title: 'Typed Predictions',
    desc: 'Typed output (float) using a signature like question → answer: float.',
    helpTitle: 'What is it?',
    helpText:
      'DSPy can parse typed outputs from the model. Here we ask for a float output. This is useful when you want structured, machine-readable outputs (numbers, lists, etc.).',
    hints: [
      'Ask questions that naturally produce a number.',
      'If the model returns non-numeric text, refine the question or add a System instruction.',
    ],
    examples: [
      { label: 'Probability as float', input: 'Probability that sum of two dice is 2. Output as a float.', system: 'Return only a float number.' },
      { label: 'Tax rate', input: 'Convert 7% to a decimal float.', system: 'Return only a float.' },
    ],
    endpoint: '/api/typed',
    inputLabel: 'Question',
    method: 'POST',
  },
  rag: {
    title: 'Retrieval Augmented Generation',
    desc: 'Retrieve local documents, then answer using context + question → response.',
    helpTitle: 'What is it?',
    helpText:
      'RAG combines retrieval (getting relevant context) with generation (answering). In this sample, retrieval is a small local in-memory document list, and DSPy answers using that context.',
    hints: [
      'Try increasing k if the answer seems missing context.',
      'Ask questions that match the provided local docs (DSPy / FastAPI / Docker Compose).',
    ],
    examples: [
      { label: 'What is DSPy?', input: 'What is DSPy?', k: 3, system: 'Use the context and be brief.' },
      { label: 'Explain Docker Compose', input: 'Explain Docker Compose.', k: 3, system: 'Use the context only.' },
    ],
    endpoint: '/api/rag',
    inputLabel: 'Question',
    method: 'POST',
  },
  multihop: {
    title: 'Multihop Reasoning',
    desc: 'Decompose into subquestions, retrieve per hop, then answer.',
    helpTitle: 'What is it?',
    helpText:
      'Multihop combines decomposition + retrieval. The model first proposes subquestions, we retrieve for each, then produce a final answer using all gathered context.',
    hints: [
      'Ask questions that require multiple pieces of info.',
      'If decomposition is weird, add a System instruction like “produce 2-4 subquestions”.',
    ],
    examples: [
      { label: 'DSPy + FastAPI', input: 'How does this project use DSPy together with FastAPI?', k: 2, system: 'Decompose into a few subquestions.' },
      { label: 'Compose + env', input: 'How does Docker Compose provide the OpenAI key to the app?', k: 2, system: 'Think in steps.' },
    ],
    endpoint: '/api/multihop',
    inputLabel: 'Question',
    method: 'POST',
  },
  teleprompter: {
    title: 'Teleprompter (Few-shot)',
    desc: 'LabeledFewShot compile demo: compiles a predictor using small labeled examples.',
    helpTitle: 'What is it?',
    helpText:
      'Teleprompters/optimizers can “compile” your DSPy program by selecting demonstrations (few-shot examples) to improve performance for your task. This demo uses LabeledFewShot with a tiny in-code trainset.',
    hints: [
      'In real projects, you’d use a representative dataset and a metric.',
      'This demo is intentionally small to keep costs and complexity low.',
    ],
    examples: [
      { label: 'Capital question', input: 'What is the capital of Thailand?', system: 'Answer with just the city name.' },
      { label: 'Math', input: 'What is 12 * 12?', system: 'Answer with just the number.' },
    ],
    endpoint: '/api/teleprompter',
    inputLabel: 'Question',
    method: 'POST',
  },
  assistant: {
    title: 'Assistant (ReAct)',
    desc: 'ReAct agent with simple tools (local search + calculator).',
    helpTitle: 'What is it?',
    helpText:
      'An “assistant” can use tools. DSPy ReAct repeatedly reasons about the task and decides whether to call a tool. This demo provides a small local search tool + a calculator.',
    hints: [
      'Ask things that benefit from tools, e.g. “search_local: ...” style questions, or arithmetic.',
      'If you want a specific behavior, set System like “always use the search tool first”.',
    ],
    examples: [
      { label: 'Calc', input: 'Compute (19*3) + 7.', system: 'Use the calculator tool.' },
      { label: 'Search local docs', input: 'Search what DSPy is and summarize in 2 sentences.', system: 'Use the search tool.' },
    ],
    endpoint: '/api/assistant',
    inputLabel: 'Task / Question',
    method: 'POST',
  },
  data_generation: {
    title: 'Data Generation',
    desc: 'Generate a list of questions from a topic.',
    helpTitle: 'What is it?',
    helpText:
      'Data generation is useful for creating synthetic training/eval sets (questions, summaries, labels). Here we generate a list of questions from a topic as a simple example.',
    hints: [
      'Good topics are specific, e.g. “FastAPI error handling” instead of “Python”.',
      'Add System instructions like “generate 10 questions” or “beginner level”.',
    ],
    examples: [
      { label: 'FastAPI', input: 'FastAPI basics', system: 'Generate 8 questions for beginners.' },
      { label: 'DSPy', input: 'DSPy signatures and modules', system: 'Generate 10 interview questions.' },
    ],
    endpoint: '/api/data_generation',
    inputLabel: 'Topic',
    method: 'POST',
  },
  fine_tuning: {
    title: 'Fine-tuning',
    desc: 'Placeholder in this sample (not implemented).',
    helpTitle: 'What is it?',
    helpText:
      'Fine-tuning is the process of training model weights on a dataset. DSPy has utilities that can integrate fine-tuning workflows, but this sample does not implement a full fine-tune pipeline yet.',
    hints: ['Next step: define a dataset + metric, then consider DSPy optimizers or fine-tuning approaches.'],
    examples: [],
    endpoint: '/api/fine_tuning',
    inputLabel: 'Input',
    method: 'GET',
  },
  inspect_history: {
    title: 'Inspect History (DSPy)',
    desc: 'Show DSPy global LM call history (pretty printed).',
    helpTitle: 'What is it?',
    helpText:
      'DSPy keeps a global history of LM calls. `dspy.inspect_history(n=...)` pretty-prints the most recent calls (prompt/messages, completions, metadata). Run any feature, then inspect history here.',
    hints: [
      'Run a few features first so there is something to inspect.',
      'Increase n to see more calls (this uses the k/n field).',
    ],
    examples: [{ label: 'Show last 5', n: 5 }],
    endpoint: '/api/inspect_history',
    inputLabel: 'Input',
    method: 'GET',
  },
  chat: {
    title: 'Chat (raw)',
    desc: 'Direct /chat endpoint: system + message → reply.',
    helpTitle: 'What is it?',
    helpText:
      'This is the simplest “chat” call backed by DSPy. The UI stores a transcript-style history (user + assistant messages) on your machine using localStorage.',
    hints: [
      'Use System to control style, e.g. “be concise”.',
      'Your chat history is local to your browser (not stored on the server).',
    ],
    examples: [
      { label: 'Hello', input: 'Hello! Who are you?', system: 'Be friendly but brief.' },
      { label: 'Summarize', input: 'Summarize DSPy in 3 bullet points.', system: 'Output bullets only.' },
    ],
    endpoint: '/chat',
    inputLabel: 'Message',
    method: 'POST',
  },
};

let currentFeature = 'qa';

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveHistory(hist) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(hist));
}

let historyState = loadHistory();

function nowStamp() {
  return new Date().toLocaleString();
}

function clip(s, n = 90) {
  const t = String(s || '');
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
}

function setStatus(text, isError = false) {
  elStatus.textContent = text || '';
  elStatus.classList.toggle('error', !!isError);
}

function setBusy(isBusy) {
  elRunBtn.disabled = isBusy;
  elInput.disabled = isBusy;
  elSystem.disabled = isBusy;
  elModel.disabled = isBusy;
  elK.disabled = isBusy;
}

function pretty(obj) {
  if (typeof obj === 'string') return obj;
  return JSON.stringify(obj, null, 2);
}

function updateFeatureUI(featureKey) {
  const f = FEATURES[featureKey];
  if (!f) return;
  currentFeature = featureKey;

  elFeatureTitle.textContent = f.title;
  elFeatureDesc.textContent = f.desc;
  elInputLabel.textContent = f.inputLabel;

  elHelpTitle.textContent = f.helpTitle || '';
  elHelpText.textContent = f.helpText || '';

  elHints.innerHTML = '';
  (f.hints || []).forEach((h) => {
    const div = document.createElement('div');
    div.className = 'hint';
    div.textContent = h;
    elHints.appendChild(div);
  });

  elExamples.innerHTML = '';
  (f.examples || []).forEach((ex) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.textContent = ex.label;
    btn.addEventListener('click', () => {
      if (typeof ex.model === 'string') elModel.value = ex.model;
      if (typeof ex.k === 'number') elK.value = String(ex.k);
      if (typeof ex.n === 'number') elK.value = String(ex.n);
      if (typeof ex.system === 'string') elSystem.value = ex.system;
      if (typeof ex.input === 'string') elInput.value = ex.input;
      setStatus('Loaded example. Click Run.');
    });
    elExamples.appendChild(btn);
  });

  const enableK = featureKey === 'rag' || featureKey === 'multihop' || featureKey === 'assistant' || featureKey === 'inspect_history';
  elK.parentElement.style.display = enableK ? '' : 'none';

  if (featureKey === 'inspect_history') {
    elKLabel.textContent = 'n (last calls)';
    if (!elK.value) elK.value = '5';
  } else {
    elKLabel.textContent = 'k (retrieval)';
  }

  const showSystem = featureKey !== 'fine_tuning' && featureKey !== 'inspect_history';
  elSystem.parentElement.style.display = showSystem ? '' : 'none';

  // Show inspect history panel on the right for Chat.
  if (elInspectPanel) {
    elInspectPanel.style.display = featureKey === 'chat' ? '' : 'none';
  }

  if (featureKey === 'fine_tuning' || featureKey === 'inspect_history') {
    elInput.value = '';
    elInput.placeholder = 'No input needed.';
    elInput.disabled = true;
  } else {
    elInput.disabled = false;
    elInput.placeholder = 'Type here...';
  }

  document.querySelectorAll('.menu-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.feature === featureKey);
  });

  renderHistory();

  if (featureKey === 'chat') {
    refreshInspectHistory();
  }
}

async function refreshInspectHistory() {
  if (!elInspectPanel || elInspectPanel.style.display === 'none') return;
  const n = elInspectN && elInspectN.value ? Number(elInspectN.value) : 5;
  try {
    const res = await fetch(`/api/inspect_history?n=${encodeURIComponent(n)}`);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = data && data.detail ? data.detail : 'Request failed';
      throw new Error(detail);
    }
    elInspectOutput.textContent = (data && data.text) || '';
  } catch (e) {
    elInspectOutput.textContent = String(e && e.message ? e.message : e);
  }
}

function renderHistory() {
  const entries = Array.isArray(historyState[currentFeature]) ? historyState[currentFeature] : [];
  elHistory.innerHTML = '';

  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'help-text';
    empty.textContent = 'No history yet.';
    elHistory.appendChild(empty);
    return;
  }

  if (currentFeature === 'chat') {
    // Render as transcript blocks.
    entries.slice(-30).forEach((m) => {
      const item = document.createElement('div');
      item.className = 'history-item';
      const meta = document.createElement('div');
      meta.className = 'history-meta';
      meta.textContent = m.ts || '';

      const text = document.createElement('div');
      text.className = 'history-text';
      const role = document.createElement('span');
      role.className = 'history-role';
      role.textContent = m.role;
      text.appendChild(role);
      text.appendChild(document.createTextNode(m.text || ''));

      item.appendChild(meta);
      item.appendChild(text);
      elHistory.appendChild(item);
    });
    return;
  }

  entries.slice(-30).reverse().forEach((e) => {
    const item = document.createElement('div');
    item.className = 'history-item';

    const meta = document.createElement('div');
    meta.className = 'history-meta';
    meta.textContent = `${e.ts || ''}${e.model ? ' • ' + e.model : ''}`;

    const text = document.createElement('div');
    text.className = 'history-text';
    text.textContent = clip(e.input || '');

    item.appendChild(meta);
    item.appendChild(text);
    item.addEventListener('click', () => {
      if (typeof e.model === 'string') elModel.value = e.model;
      if (typeof e.k === 'number') elK.value = String(e.k);
      if (typeof e.system === 'string') elSystem.value = e.system;
      if (typeof e.input === 'string') elInput.value = e.input;
      if (e.output !== undefined) elOutput.textContent = pretty(e.output);
      setStatus('Loaded from history.');
    });
    elHistory.appendChild(item);
  });
}

async function apiCall(featureKey) {
  const f = FEATURES[featureKey];
  if (!f) throw new Error('Unknown feature');

  if (f.method === 'GET') {
    let url = f.endpoint;
    if (featureKey === 'inspect_history') {
      const n = elK.value ? Number(elK.value) : 5;
      url = `${url}?n=${encodeURIComponent(n)}`;
    }

    const res = await fetch(url);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = data && data.detail ? data.detail : 'Request failed';
      throw new Error(detail);
    }
    return data;
  }

  const system = (elSystem.value || '').trim();
  const model = (elModel.value || '').trim();
  const input = (elInput.value || '').trim();
  const k = (elK.value || '').trim();

  if (featureKey !== 'fine_tuning' && !input) {
    throw new Error('Input is required');
  }

  let payload;
  if (featureKey === 'chat') {
    payload = { message: input };
    if (system) payload.system = system;
    if (model) payload.model = model;
  } else {
    payload = { input };
    if (system) payload.system = system;
    if (model) payload.model = model;
    if (k) payload.k = Number(k);
  }

  const res = await fetch(f.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data && data.detail ? data.detail : 'Request failed';
    throw new Error(detail);
  }
  return data;
}

document.querySelectorAll('.menu-item').forEach((btn) => {
  btn.addEventListener('click', () => updateFeatureUI(btn.dataset.feature));
});

elForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  setStatus('');

  try {
    setBusy(true);
    setStatus('Running...');
    const data = await apiCall(currentFeature);
    elOutput.textContent = pretty(data);

    // Persist history.
    if (!Array.isArray(historyState[currentFeature])) historyState[currentFeature] = [];

    if (currentFeature === 'chat') {
      const input = (elInput.value || '').trim();
      // Note: input was cleared earlier in the old chat UI, but here we keep it.
      // For chat, we store transcript messages.
      historyState.chat.push({ ts: nowStamp(), role: 'user', text: input });
      historyState.chat.push({ ts: nowStamp(), role: 'assistant', text: data.reply || '' });
    } else {
      historyState[currentFeature].push({
        ts: nowStamp(),
        input: (elInput.value || '').trim(),
        system: (elSystem.value || '').trim(),
        model: (elModel.value || '').trim(),
        k: elK.value ? Number(elK.value) : undefined,
        output: data,
      });
    }

    saveHistory(historyState);
    renderHistory();

    if (currentFeature === 'chat') {
      refreshInspectHistory();
    }

    setStatus('Done');
  } catch (err) {
    elOutput.textContent = '';
    setStatus(String(err && err.message ? err.message : err), true);
  } finally {
    setBusy(false);
  }
});

elClearBtn.addEventListener('click', () => {
  elOutput.textContent = '';
  setStatus('');
});

elClearHistoryBtn.addEventListener('click', () => {
  historyState[currentFeature] = [];
  saveHistory(historyState);
  renderHistory();
  setStatus('History cleared.');
});

if (elInspectRefreshBtn) {
  elInspectRefreshBtn.addEventListener('click', () => {
    refreshInspectHistory();
  });
}

if (elInspectN) {
  elInspectN.addEventListener('change', () => {
    refreshInspectHistory();
  });
}

updateFeatureUI('qa');
