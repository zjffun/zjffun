import { createDraftStore } from './page-drafts.js';
import { renderConflicts } from './page-conflicts.js';

const edit = document.querySelector('[data-edit-page]');
const dialog = document.querySelector('.page-editor');
const field = dialog.querySelector('textarea');
const conflictList = dialog.querySelector('[data-conflicts]');
const saveButtons = document.querySelectorAll('[data-save-editor]');
const discard = dialog.querySelector('[data-discard-editor]');
const zh = document.documentElement.lang.startsWith('zh');
const endpoint = '/__page-editor?' + new URLSearchParams({ file: edit.dataset.editPage.slice(1) });
const drafts = createDraftStore(edit.dataset.editPage);
const receipt = document.querySelector('.page-edit-receipt');
const receiptKey = 'zjffun:page-saved:' + edit.dataset.editPage;

const toBody = source => source.replace(/^\s*<!--\s*updated:[^\n]*?-->\r?\n?/, '').replaceAll('\r\n', '\n');
const hasMarkers = /^(?:<{7} Draft|\|{7} Original|={7}|>{7} Disk)$/m;
let original;
let mode;
let busy = false;
let review = false;
let draftStored = true;
let codeEditor;
let editorLoading;

const dirty = () => original !== undefined && field.value !== toBody(original);

function focusSource() {
  if (codeEditor) codeEditor.focus();
  else field.focus();
}

function enhanceSource() {
  editorLoading ||= import('./html-code-editor.js')
    .then(({ mountHtmlEditor }) => { codeEditor = mountHtmlEditor(field); })
    .catch(error => console.error('CodeMirror failed to load; using the HTML text field.', error));
}

function message(chinese, english) {
  dialog.querySelector('[role=status]').textContent = zh ? chinese : english;
}

function warnBeforeLeaving(event) {
  event.preventDefault();
  event.returnValue = '';
}

function persist() {
  if (original === undefined) return;
  const draft = dirty() ? { original, body: field.value, mode, review } : undefined;
  draftStored = drafts.save(draft);
  if (!draftStored && draft) window.addEventListener('beforeunload', warnBeforeLeaving);
  else window.removeEventListener('beforeunload', warnBeforeLeaving);
  edit.textContent = draft ? (zh ? '继续编辑' : 'Resume editing') : (zh ? '编辑' : 'Edit');
}

function refreshControls() {
  const unresolved = hasMarkers.test(field.value);
  for (const button of saveButtons) {
    button.disabled = busy || !dirty() || unresolved;
  }
  discard.disabled = busy || !dirty();
}

function updateStatus() {
  refreshControls();
  if (!draftStored) {
    message('草稿存储不可用，请先保存到文件再离开。', 'Draft storage is unavailable. Save to the file before leaving.');
  } else if (hasMarkers.test(field.value)) {
    message('两边改到了同一处。逐处选择要保留的内容，或在下方手动合并。',
      'Both versions changed the same text. Resolve each conflict or edit the HTML manually.');
  } else if (review) {
    message('请检查合并结果，确认后保存到文件。', 'Review the merged result, then save it to the file.');
  } else if (dirty()) {
    message('草稿已保存在此浏览器，尚未写入文件。', 'Draft kept in this browser. The file is unchanged.');
  } else {
    message('', '');
  }
}

function updateConflicts() {
  return renderConflicts(conflictList, field.value, zh, (start, marked, resolution) => {
    field.setRangeText(resolution, start, start + marked.length);
    codeEditor?.replace(start, start + marked.length, resolution);
    persist();
    const remaining = updateConflicts();
    updateStatus();
    if (remaining) conflictList.querySelector('button')?.focus();
    else focusSource();
  });
}

function setMode(next) {
  mode = next;
  const showSource = next === 'source';
  dialog.querySelector('[data-source-view]').hidden = !showSource;
  dialog.querySelector('[data-source-actions]').hidden = !showSource;
  dialog.querySelector('[data-draft-view]').hidden = showSource;
  dialog.querySelector('[data-draft-actions]').hidden = showSource;
  if (showSource || next === 'recovery') {
    if (!dialog.open) dialog.showModal();
  } else if (dialog.open) {
    dialog.close();
  }
}

function showEditor() {
  setMode('source');
  codeEditor?.sync();
  enhanceSource();
  if (updateConflicts()) conflictList.querySelector('button')?.focus();
  else focusSource();
}

async function openEditor(draft) {
  if (busy) return;
  receipt.textContent = '';
  drafts.select(draft);
  busy = edit.disabled = field.disabled = true;
  codeEditor?.updateAccess();
  setMode('source');
  message('正在读取 HTML…', 'Loading HTML…');
  refreshControls();
  try {
    const response = await fetch(endpoint);
    if (!response.ok) throw new Error();
    const { source } = await response.json();
    const restore = draft && draft.body.trimEnd() !== toBody(source).trimEnd();
    original = restore ? draft.original : source;
    field.value = restore ? draft.body : toBody(source);
    review = Boolean(restore && draft.review);
    field.disabled = false;
    codeEditor?.reset();
    showEditor();
    persist();
    updateStatus();
    if (restore && toBody(original) !== toBody(source) && draftStored && !review && !hasMarkers.test(field.value)) {
      message('草稿已恢复。磁盘正文有变动，保存时会检查并合并。',
        'Draft restored. The file changed on disk and will be merged when you save.');
    }
  } catch {
    original = draft?.original;
    field.value = draft?.body ?? '';
    review = Boolean(draft?.review);
    showEditor();
    field.disabled = !draft;
    message('无法读取源文件。请确认开发服务仍在运行，再试一次。',
      'Could not read the source file. Check the dev server and try again.');
  } finally {
    busy = false;
    field.disabled = original === undefined;
    codeEditor?.updateAccess();
    edit.disabled = false;
    refreshControls();
  }
}

function showRecovery(records) {
  const format = new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en', { dateStyle: 'medium', timeStyle: 'short' });
  const list = dialog.querySelector('[data-draft-list]');
  list.replaceChildren(...records.map(draft => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const date = format.format(draft.updatedAt);
    button.textContent = (zh ? '恢复 ' : 'Restore ') + date;
    button.addEventListener('click', () => openEditor(draft));
    const preview = document.createElement('p');
    preview.textContent = excerpt(draft);
    item.append(button, preview);
    return item;
  }));
  setMode('recovery');
  message('这篇有保存在此浏览器的草稿。', 'This page has drafts saved in this browser.');
  list.querySelector('button')?.focus();
}

function excerpt(draft) {
  const current = draft.body.split('\n');
  const originalLines = toBody(draft.original).split('\n');
  const changed = current.findIndex((line, index) => line !== originalLines[index]);
  if (changed >= 0) return current.slice(changed, changed + 2).join(' ').trim().slice(0, 180);
  return draft.body.trim().slice(0, 180);
}

function closeEditor() {
  if (busy) return;
  setMode(null);
  persist();
  edit.focus();
}

async function save() {
  if (busy || !dirty() || hasMarkers.test(field.value)) return;
  busy = field.readOnly = true;
  codeEditor?.updateAccess();
  refreshControls();
  message('正在写入文件…', 'Saving to the file…');
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ original, body: field.value }),
    });
    if (response.status === 409) {
      const merged = await response.json();
      original = merged.source;
      field.value = merged.body;
      review = true;
      if (!dirty()) {
        persist();
        location.reload();
        return;
      }
      showEditor();
      persist();
      updateStatus();
      return;
    }
    if (!response.ok) throw new Error();
    const { source } = await response.json();
    original = source;
    field.value = toBody(source);
    review = false;
    persist();
    try { sessionStorage.setItem(receiptKey, 'saved'); } catch {}
    location.reload();
  } catch {
    message(draftStored ? '保存失败，草稿仍在此浏览器。请重试。' : '保存失败。请先复制草稿再离开。',
      draftStored ? 'Save failed. The draft is still in this browser. Try again.' : 'Save failed. Copy the draft before leaving.');
  } finally {
    busy = field.readOnly = false;
    codeEditor?.updateAccess();
    refreshControls();
  }
}

export async function openFromPage() {
  receipt.textContent = '';
  const current = drafts.current();
  if (current) {
    await openEditor(current);
  } else {
    const records = drafts.list();
    if (records.length) showRecovery(records);
    else await openEditor();
  }
}

for (const button of dialog.querySelectorAll('[data-close-editor], [data-dismiss-drafts]')) {
  button.addEventListener('click', closeEditor);
}
dialog.querySelector('[data-start-fresh]').addEventListener('click', () => openEditor());
discard.addEventListener('click', () => {
  if (!confirm(zh ? '丢弃这份未保存的草稿？' : 'Discard this unsaved draft?')) return;
  field.value = toBody(original);
  codeEditor?.sync();
  review = false;
  closeEditor();
});
for (const button of saveButtons) button.addEventListener('click', save);
field.addEventListener('input', () => {
  persist();
  updateConflicts();
  updateStatus();
});
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeEditor();
});
document.addEventListener('keydown', event => {
  if (mode === 'source' && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    save();
  }
});
export async function restoreEditor() {
  const existing = drafts.current();
  try {
    if (sessionStorage.getItem(receiptKey)) {
      sessionStorage.removeItem(receiptKey);
      receipt.textContent = zh ? '已保存到文件' : 'Saved to file';
    }
  } catch {}
  if (existing) {
    edit.textContent = zh ? '继续编辑' : 'Resume editing';
    if (existing.mode || existing.open) await openEditor(existing);
  }
}
