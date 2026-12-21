'use strict';
const tg = window.Telegram?.WebApp;
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const buttons = document.querySelectorAll('#quick button');
const coefficients = {вода:1, чай:.98, кофе:.90, сок:.86, молоко:.87, газировка:.85};
const format = n => n.toLocaleString('ru-RU', {maximumFractionDigits:1});
let busy = false;

function day() {
  return new Date().toLocaleDateString('sv');
}

function read(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; }
  catch { return fallback; }
}

function progress() {
  const norm = Number(read('water_daily_norm', 2000)) || 2000;
  const total = read('water_last_saved_date') === day()
    ? Number(read('water_today_amount', 0)) || 0 : 0;
  const percent = total * 100 / norm;
  $('total').textContent = format(total);
  $('goal').textContent = 'из ' + format(norm) + ' мл';
  $('percent').textContent = format(Math.floor(percent * 10) / 10) + '%';
  $('ring').setAttribute('stroke-dasharray', Math.min(100, percent) + ' 100');
  $('ring').style.visibility = total ? 'visible' : 'hidden';
  return total;
}

function select(ml) {
  $('volume').value = ml;
  $('ml').textContent = format(ml) + ' мл';
  $('add').textContent = 'Добавить ' + $('ml').textContent;
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(Number(button.textContent) === ml));
  }
}

function send(settings) {
  if (busy) return;
  const status = $(settings ? 'error' : 'status');
  if (!tg || tg.platform === 'unknown') {
    status.textContent = 'Открой Water через кнопку в чате с ботом после /start.';
    return;
  }
  busy = true;
  const data = settings
    ? {volume:0, daily_norm:Number($('norm').value), reminders_interval:Number($('interval').value)}
    : {volume:Number($('volume').value), drink_type:$('drink').value};
  data.offset_min = -new Date().getTimezoneOffset();
  try {
    data.request_id = crypto.randomUUID().replaceAll('-', '');
    tg.sendData(JSON.stringify(data));
  } catch {
    busy = false;
    status.textContent = 'Не удалось отправить. Попробуй ещё раз.';
    return;
  }
  try {
    if (settings) {
      localStorage.setItem('water_daily_norm', data.daily_norm);
      localStorage.setItem('water_reminders_interval', data.reminders_interval);
    } else {
      const amount = Math.round(data.volume * Math.round(100 * coefficients[data.drink_type]) / 10) / 10;
      localStorage.setItem('water_today_amount', (progress()+amount).toFixed(1));
      localStorage.setItem('water_last_saved_date', day());
    }
    progress();
  } catch { /* Telegram may disable browser storage. */ }
  status.textContent = 'Проверь подтверждение в чате.';
}

for (const button of buttons) button.onclick = () => select(Number(button.textContent));
$('volume').oninput = event => select(Number(event.target.value));
$('add').onclick = () => send(false);
$('open').onclick = () => {
  $('norm').value = read('water_daily_norm', 2000);
  $('interval').value = read('water_reminders_interval', 0);
  dialog.showModal();
};
$('close').onclick = () => dialog.close();
document.querySelector('form').onsubmit = event => {
  event.preventDefault();
  send(true);
};
tg?.ready();
tg?.expand();
select(250);
progress();
document.addEventListener('visibilitychange', progress);
setInterval(progress, 60000);
$('status').textContent = 'Прогресс на этом устройстве';

