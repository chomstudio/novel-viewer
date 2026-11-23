(() => {
  const root = document.documentElement;
  const defaults = { theme: 'system', size: 'medium' };
  const allowed = { theme: ['system', 'light', 'dark'], size: ['small', 'medium', 'large'] };
  // 保存が制限されたブラウザでも、開いているページでは設定を変更できます。
  for (const [key, fallback] of Object.entries(defaults)) {
    let value = fallback;
    try {
      const saved = localStorage.getItem('novels-mockup-' + key);
      if (allowed[key].includes(saved)) value = saved;
    } catch {}
    root.dataset[key] = value;
  }
  document.addEventListener('DOMContentLoaded', () => {
    const settings = document.querySelector('.settings');
    if (!settings) return;
    for (const group of settings.querySelectorAll('[data-setting]')) {
      const key = group.dataset.setting;
      const buttons = group.querySelectorAll('button');
      const updatePressed = () => {
        for (const button of buttons) {
          button.setAttribute('aria-pressed', String(button.dataset.value === root.dataset[key]));
        }
      };
      updatePressed();
      for (const button of buttons) {
        button.addEventListener('click', () => {
          root.dataset[key] = button.dataset.value;
          updatePressed();
          try {
            localStorage.setItem('novels-mockup-' + key, root.dataset[key]);
          } catch {}
        });
      }
    }
    settings.hidden = false;
  });
})();

