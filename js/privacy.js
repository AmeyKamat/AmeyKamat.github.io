// Umami's own script checks this key and sends nothing while it is set.
const OFF_KEY = 'umami.disabled';
const choice = document.querySelector('.choice');
const button = choice.querySelector('button');
const status = choice.querySelector('[role="status"]');

const isOff = () => localStorage.getItem(OFF_KEY) !== null;

function showChoice() {
  button.textContent = isOff() ? 'Turn analytics on' : 'Turn analytics off';
  status.textContent = `Analytics is ${isOff() ? 'off' : 'on'} in this browser.`;
}

function toggle() {
  if (isOff()) localStorage.removeItem(OFF_KEY);
  else localStorage.setItem(OFF_KEY, '1');
  showChoice();
}

showChoice();
choice.hidden = false;
button.addEventListener('click', toggle);
