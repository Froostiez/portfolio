// Long card texts are cut after a few lines on phones (see .cut in global.css).
// The "read more" button of a card opens its text; it stays hidden when nothing is cut.
const phone = matchMedia('(max-width: 640px)');

const parts = [...document.querySelectorAll<HTMLButtonElement>('.read-more')].map((button) => {
  const texts: HTMLElement[] = [];
  for (let el = button.previousElementSibling; el?.classList.contains('cut'); el = el.previousElementSibling) texts.push(el as HTMLElement);
  return { button, texts };
});

function update() {
  for (const { button, texts } of parts) {
    const open = button.getAttribute('aria-expanded') === 'true';
    const shown = texts.find((t) => t.offsetHeight > 0);
    if (shown) button.hidden = !open && shown.scrollHeight - shown.clientHeight < 4;
  }
}

for (const { button, texts } of parts) {
  button.addEventListener('click', (e) => {
    e.preventDefault();   // the button sits in a card that is a link
    e.stopPropagation();
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    texts.forEach((t) => t.classList.toggle('open', open));
  });
}

phone.addEventListener('change', update);
document.fonts?.ready.then(update);
new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
update();
