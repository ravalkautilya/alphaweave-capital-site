/* Assistant demos: a Replay button appears when a demo ends. Native controls still pause and seek. */
(() => {
  document.querySelectorAll('.aw-demo-frame video').forEach((video) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'aw-replay';
    button.textContent = '↺ Replay';
    button.hidden = true;
    video.parentElement.append(button);
    video.addEventListener('ended', () => { button.hidden = false; });
    video.addEventListener('play', () => { button.hidden = true; });
    button.addEventListener('click', () => { video.currentTime = 0; video.play(); });
  });
})();
