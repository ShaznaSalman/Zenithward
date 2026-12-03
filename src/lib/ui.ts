/**
 * Site-styled replacements for the browser's built-in pop-ups. confirm() and alert() always show the
 * site's address ("localhost:4321 says…"), so the site uses these instead.
 */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const BELL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
const WARN = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.2M12 17.2v.1"/></svg>';

interface ConfirmOpts { title?: string; ok?: string; cancel?: string; danger?: boolean }

/** A themed yes/no dialog. Resolves true if the user confirms. */
export function confirmDialog(message: string, opts: ConfirmOpts = {}): Promise<boolean> {
  const { title = 'Are you sure?', ok = 'Yes', cancel = 'Cancel', danger = false } = opts;
  const dlg = document.createElement('dialog');
  dlg.className = 'zw-confirm';
  dlg.innerHTML = `
    <form method="dialog">
      <span class="zw-confirm-icon${danger ? ' is-danger' : ''}">${WARN}</span>
      <h2>${esc(title)}</h2>
      <p>${esc(message)}</p>
      <div class="zw-confirm-actions">
        <button class="btn btn-ghost" value="cancel" autofocus>${esc(cancel)}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" value="ok">${esc(ok)}</button>
      </div>
    </form>`;
  document.body.appendChild(dlg);
  return new Promise((resolve) => {
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close('cancel'); });
    dlg.addEventListener('close', () => { resolve(dlg.returnValue === 'ok'); dlg.remove(); }, { once: true });
    dlg.showModal();
  });
}

interface ToastOpts { title: string; body?: string; url?: string; linkText?: string; label?: string; timeout?: number; onClose?: () => void }

/** An in-site notification card (top-right on desktop, top on phones). Stays until dismissed unless `timeout` is set. */
export function toast({ title, body = '', url, linkText = 'Details', label = 'Reminder', timeout, onClose }: ToastOpts) {
  let stack = document.getElementById('zw-toasts');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'zw-toasts';
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = 'zw-toast';
  el.innerHTML = `
    <span class="zw-toast-icon">${BELL}</span>
    <div class="zw-toast-text">
      <span class="zw-toast-label">Zenithward · ${esc(label)}</span>
      <strong>${esc(title)}</strong>
      ${body ? `<span class="zw-toast-body">${esc(body.length > 160 ? `${body.slice(0, 160)}…` : body)}</span>` : ''}
      ${url ? `<a href="${esc(url)}">${esc(linkText)} →</a>` : ''}
    </div>
    <button type="button" class="zw-toast-x" aria-label="Dismiss">×</button>`;
  const close = () => {
    if (el.classList.contains('is-out')) return;
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 250);
    onClose?.();
  };
  el.querySelector('.zw-toast-x')!.addEventListener('click', close);
  el.querySelector('a')?.addEventListener('click', close); // opening the details counts as reading it
  stack.appendChild(el);
  if (timeout) setTimeout(close, timeout);
  return close;
}
