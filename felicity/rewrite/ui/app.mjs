const body = document.body;
const talk = document.querySelector('#talk-button');
const ask = document.querySelector('#ask-button');
const status = document.querySelector('#status-line');
const statusText = status.querySelector('span:last-child');
const empty = document.querySelector('#empty-state');
const messages = document.querySelector('#messages');
const composer = document.querySelector('#composer');
const input = document.querySelector('#message-input');
const setup = document.querySelector('#setup-card');

function setState(next, text) {
  body.dataset.state = next;
  body.classList.toggle('status-listening', next === 'listening');
  body.classList.toggle('status-thinking', next === 'thinking');
  statusText.textContent = text;
  talk.querySelector('strong').textContent = next === 'listening' ? 'Listening…' : 'Talk to Felicity';
  talk.querySelector('small').textContent = next === 'listening' ? 'Press again when you are finished' : 'Press once, then speak normally';
}

function addMessage(kind, text) {
  empty.hidden = true;
  messages.hidden = false;
  const item = document.createElement('div');
  item.className = `message ${kind}`;
  item.textContent = text;
  messages.append(item);
  messages.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

function openComposer() {
  composer.hidden = false;
  input.focus();
  setState('typing', 'Type your question below');
}

talk.addEventListener('click', () => {
  if (body.dataset.state === 'listening') {
    setState('thinking', 'I’m thinking…');
    window.setTimeout(() => {
      addMessage('felicity', 'I’m ready for your words. Voice input will connect here when your microphone is set up.');
      setState('ready', 'Ready when you are');
    }, 550);
    return;
  }
  if (body.dataset.state === 'thinking') return;
  setState('listening', 'I’m listening…');
});

ask.addEventListener('click', openComposer);

composer.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return input.focus();
  addMessage('user', text);
  input.value = '';
  setState('thinking', 'I’m thinking…');
  window.setTimeout(() => {
    addMessage('felicity', 'Thanks — I’ll be able to answer this when the Core service is connected.');
    setState('ready', 'Ready when you are');
  }, 650);
});

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    composer.requestSubmit();
  }
});

document.querySelector('#settings-button').addEventListener('click', () => {
  setup.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setState('ready', 'Here are the choices you can change');
});
document.querySelector('#learn-button').addEventListener('click', () => {
  addMessage('felicity', 'You stay in control. I ask before I change files, open things, or use computer controls.');
});

for (const button of document.querySelectorAll('.small-button')) {
  button.addEventListener('click', () => {
    button.textContent = 'Soon';
    button.setAttribute('aria-label', 'This setup step will be available soon');
    setState('ready', 'We’ll guide you through this during setup');
  });
}
