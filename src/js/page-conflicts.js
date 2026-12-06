const conflict = /^<<<<<<< Draft\n([\s\S]*?)^\|{7} Original\n([\s\S]*?)^={7}\n([\s\S]*?)^>{7} Disk(?:\n|$)/gm;

export function renderConflicts(container, value, zh, resolve) {
  const matches = [...value.matchAll(conflict)];
  container.hidden = !matches.length;
  container.replaceChildren(...matches.map((match, index) => {
    const [marked, draft, original, disk] = match;
    const section = document.createElement('section');
    section.className = 'page-conflict';
    const title = document.createElement('h3');
    title.textContent = zh ? '冲突 ' + (index + 1) : 'Conflict ' + (index + 1);
    const sides = document.createElement('div');
    sides.className = 'page-conflict-sides';
    for (const [label, text] of [[zh ? '我的草稿' : 'My draft', draft], [zh ? '磁盘版本' : 'On disk', disk]]) {
      const side = document.createElement('div');
      const caption = document.createElement('h4');
      caption.textContent = label;
      const preview = document.createElement('pre');
      preview.textContent = text || (zh ? '此段已删除' : 'This section was deleted');
      side.append(caption, preview);
      sides.append(side);
    }

    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = zh ? '查看共同原文' : 'Show the original';
    const preview = document.createElement('pre');
    preview.textContent = original;
    details.append(summary, preview);
    const actions = document.createElement('div');
    actions.className = 'page-edit-actions';
    const choices = zh ? ['保留我的', '采用磁盘版本', '保留两边'] : ['Keep mine', 'Use disk version', 'Keep both'];
    for (const [position, text] of [draft, disk, draft + disk].entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choices[position];
      button.addEventListener('click', () => resolve(match.index, marked, text));
      actions.append(button);
    }
    section.append(title, sides, details, actions);
    return section;
  }));
  return matches.length;
}
