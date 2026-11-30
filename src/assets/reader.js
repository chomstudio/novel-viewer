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
    // 配色・文字サイズの設定グループは、ヘッダーと本文ページの両方にあり得ます。
    // どのグループを変更しても、同じ設定の全グループへ反映します。
    const groups = [...document.querySelectorAll('[data-setting]')];
    const syncGroup = (group) => {
      const key = group.dataset.setting;
      for (const button of group.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.dataset.value === root.dataset[key]));
      }
    };
    for (const group of groups) {
      const key = group.dataset.setting;
      syncGroup(group);
      for (const button of group.querySelectorAll('button')) {
        button.addEventListener('click', () => {
          root.dataset[key] = button.dataset.value;
          for (const other of groups) {
            if (other.dataset.setting === key) syncGroup(other);
          }
          try {
            localStorage.setItem('novels-mockup-' + key, root.dataset[key]);
          } catch {}
        });
      }
    }
    const settings = document.querySelector('.settings');
    if (settings) settings.hidden = false;

    // 作品ページのシーズンタブ。新しい順に並んでおり、初期表示は最新のシーズンです。
    for (const tabs of document.querySelectorAll('[data-season-tabs]')) {
      const buttons = [...tabs.querySelectorAll('[data-season-tab]')];
      const panels = [...tabs.querySelectorAll('[data-season-panel]')];
      const activate = (number) => {
        for (const button of buttons) {
          button.setAttribute('aria-selected', String(button.dataset.seasonTab === number));
        }
        for (const panel of panels) {
          panel.hidden = panel.dataset.seasonPanel !== number;
        }
      };
      for (const button of buttons) {
        button.addEventListener('click', () => activate(button.dataset.seasonTab));
      }
      if (buttons.length) activate(buttons[0].dataset.seasonTab);
    }

    // 本文ページ下部の固定ドック。スクロール位置のメーターを表示します。
    const dock = document.querySelector('[data-reader-dock]');
    if (dock) {
      dock.hidden = false;
      document.body.classList.add('has-reader-dock');
      const bar = dock.querySelector('[data-progress-bar]');
      const label = dock.querySelector('[data-progress-label]');
      const update = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
        if (bar) bar.style.width = String(Math.round(ratio * 100)) + '%';
        if (label) label.textContent = String(Math.round(ratio * 100)) + '%';
      };
      window.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    }
  });
})();
