/* Private, device-local study progress. No account or network required. */
(() => {
  const boxes = Array.from(document.querySelectorAll('input[data-section]'));
  if (!boxes.length) return;
  const key = 'cg-study-what-is-christianity-v1';
  let done = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) done = new Set(saved.filter(id => boxes.some(box => box.dataset.section === id)));
  } catch { /* reading remains usable when storage is disabled */ }
  const progress = document.getElementById('study-progress');
  const label = document.getElementById('study-progress-label');
  const reset = document.getElementById('study-reset');
  const panel = document.querySelector('.study-progress');
  function update() {
    for (const box of boxes) {
      box.checked = done.has(box.dataset.section);
      const link = document.querySelector('.study-contents a[href="#' + box.dataset.section + '"]');
      if (link) link.dataset.done = String(box.checked);
    }
    progress.max = boxes.length;
    progress.value = done.size;
    label.textContent = done.size + ' of ' + boxes.length + ' sections studied';
    try { localStorage.setItem(key, JSON.stringify([...done])); } catch { /* session-only progress */ }
  }
  for (const box of boxes) {
    box.closest('label').hidden = false;
    box.addEventListener('change', () => {
      if (box.checked) done.add(box.dataset.section); else done.delete(box.dataset.section);
      update();
    });
  }
  reset.addEventListener('click', () => {
    if (done.size && !window.confirm('Clear your study progress on this device?')) return;
    done.clear();
    update();
  });
  panel.hidden = false;
  update();
})();
