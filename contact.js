// The copy icon beside "Email me", for anyone whose browser has no mail app behind mailto links.
// The address is read from the link when it's needed, because Cloudflare scrambles it in the HTML.

const button = document.querySelector('[data-copy-email]');
const link = button?.parentElement.querySelector('a');
const status = button?.parentElement.querySelector('[data-copy-status]');
const CONFIRM = 1600;
let timer;

if (button && navigator.clipboard) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const address = decodeURIComponent(link.href.replace(/^mailto:/, '').split('?')[0]);
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      location.href = link.href; // copying was refused, so fall back to the mail app
      return;
    }
    button.dataset.copied = '';
    status.textContent = `${address} copied`;
    clearTimeout(timer);
    timer = setTimeout(() => { delete button.dataset.copied; status.textContent = ''; }, CONFIRM);
  });
}
