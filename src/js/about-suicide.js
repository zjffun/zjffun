document.querySelectorAll('.personal-note__cover').forEach((button) => {
  button.addEventListener('click', () => {
    const player = document.getElementById(button.getAttribute('aria-controls'));
    player.src = player.dataset.src;
    player.hidden = false;
    button.hidden = true;
    player.focus();
  });
});
