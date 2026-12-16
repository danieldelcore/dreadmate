'use strict';

// Previews swap the rendered model only. The game owns the live position and
// pauses the computer while the inspector is open.
function setupDebug(view, { pause, resume, jumpToLevel }) {
  const panel = document.querySelector('#debug');
  const open = document.querySelector('#open-debug');
  const preview = document.querySelector('#debug-opponent');
  const jump = document.querySelector('#debug-jump');
  const reset = document.querySelector('#debug-reset');
  const controls = document.querySelector('#debug-controls');
  const defaults = DreadRender.defaults;
  let current;

  Descent.encounters.forEach(({ id, name }, index) => {
    preview.add(new Option((index + 1) + ' · ' + name, id));
  });
  function updatePreview() {
    view.opponent(preview.value);
    jump.textContent = 'Jump to level ' + (preview.selectedIndex + 1);
  }
  preview.addEventListener('change', updatePreview);
  jump.addEventListener('click', () => panel.close('jump'));

  function group(title, items) {
    const section = document.createElement('fieldset');
    const heading = document.createElement('legend');
    heading.textContent = title;
    section.append(heading);
    controls.append(section);

    for (const [key, name, min = .05, max = 2, step = .05] of items) {
      const degrees = min < 0;
      const row = document.createElement('div');
      row.className = 'debug-control';
      const label = document.createElement('label');
      const toggle = document.createElement('input');
      const slider = document.createElement('input');
      const value = document.createElement('output');
      slider.id = 'debug-' + key;
      slider.type = 'range';
      slider.min = min;
      slider.max = max;
      slider.step = step;
      slider.setAttribute('aria-label', name);
      value.setAttribute('for', slider.id);
      toggle.type = 'checkbox';
      toggle.setAttribute('aria-label', 'Enable ' + name);
      toggle.checked = true;
      if (degrees) label.htmlFor = slider.id;
      else label.append(toggle);
      label.append(name);
      row.append(label, slider, value);
      section.append(row);

      function update() {
        slider.disabled = !toggle.checked;
        const amount = slider.valueAsNumber;
        value.textContent = !toggle.checked ? 'Off' : degrees ? amount + '°' :
          key === 'outline' ? amount.toFixed(1) + 'px' : Math.round(amount * 100) + '%';
        slider.setAttribute('aria-valuetext', value.textContent);
        view.tune(key, toggle.checked ? amount : 0);
      }
      function restore() {
        toggle.checked = true;
        slider.value = defaults[key];
        update();
      }
      slider.addEventListener('input', update);
      toggle.addEventListener('change', update);
      reset.addEventListener('click', restore);
      restore();
    }
  }

  group('Shaders', [
    ['pixels', 'Pixelation'], ['outline', 'Outline', .1, 2, .1],
    ['dither', 'Dithering'], ['grain', 'Grain'], ['wobble', 'Wobble'],
    ['scanlines', 'Scanlines'], ['vignette', 'Vignette'],
  ]);
  group('Lighting', [
    ['ambient', 'Ambient'], ['key', 'Key light'], ['rim', 'Rim light'], ['haze', 'Haze'],
    ['azimuth', 'Rotation', -180, 180, 1], ['elevation', 'Elevation', -65, 35, 1],
  ]);

  function show() {
    if (document.querySelector('dialog[open]')) return;
    current = pause();
    if (!current) return;
    preview.value = current;
    updatePreview();
    panel.returnValue = '';
    panel.showModal();
    panel.scrollTop = 0;
  }
  open.hidden = false;
  open.addEventListener('click', show);
  document.querySelector('#close-debug').addEventListener('click', () => panel.close());
  panel.addEventListener('close', () => {
    if (panel.returnValue === 'jump') {
      jumpToLevel(preview.selectedIndex);
      return;
    }
    view.opponent(current);
    resume();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'F2' && event.key !== '`') return;
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (panel.open) panel.close();
    else show();
  });
}
