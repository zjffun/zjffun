import { html } from '@codemirror/lang-html';
import { bracketMatching, indentOnInput } from '@codemirror/language';
import { Compartment, EditorState, Transaction } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, lineNumbers } from '@codemirror/view';
import { minimalSetup } from 'codemirror';

export function mountHtmlEditor(field) {
  const readOnly = new Compartment();
  const theme = new Compartment();
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const currentTheme = () => (root.dataset.theme ? root.dataset.theme === 'dark' : systemTheme.matches) ? oneDark : [];
  const editing = () => [EditorState.readOnly.of(field.disabled || field.readOnly),
    EditorView.editable.of(!field.disabled && !field.readOnly)];
  const extensions = [
    minimalSetup, html(), lineNumbers(), indentOnInput(), bracketMatching(), EditorView.lineWrapping,
    EditorView.contentAttributes.of({ 'aria-label': field.getAttribute('aria-label'), spellcheck: 'false', autocapitalize: 'off' }),
    EditorView.updateListener.of(update => {
      if (!update.docChanged || update.transactions.every(transaction => transaction.annotation(Transaction.userEvent) === 'input.sync')) return;
      field.value = update.state.doc.toString();
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }),
  ];
  const createState = () => EditorState.create({
    doc: field.value, extensions: [...extensions, readOnly.of(editing()), theme.of(currentTheme())],
  });
  const focused = document.activeElement === field;
  const view = new EditorView({ state: createState() });
  field.after(view.dom);
  field.hidden = true;
  if (focused) view.focus();

  const syncTheme = () => view.dispatch({ effects: theme.reconfigure(currentTheme()) });
  new MutationObserver(syncTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  systemTheme.addEventListener('change', syncTheme);

  return {
    focus: () => view.focus(),
    reset: () => view.setState(createState()),
    updateAccess: () => view.dispatch({ effects: readOnly.reconfigure(editing()) }),
    replace(from, to, insert) {
      view.dispatch({
        changes: { from, to, insert },
        annotations: Transaction.userEvent.of('input.sync'),
      });
    },
    sync() {
      if (field.value === view.state.doc.toString()) return;
      this.replace(0, view.state.doc.length, field.value);
    },
  };
}
