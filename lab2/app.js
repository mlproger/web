const STORAGE_KEY = 'lab2-todo-tasks';

function element(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = options.text;
  for (const [name, value] of Object.entries(options.attributes || {})) {
    node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.filter(task => task && typeof task.id === 'string' &&
      typeof task.title === 'string' && typeof task.date === 'string' &&
      typeof task.completed === 'boolean');
  } catch {
    return [];
  }
}

let tasks = loadTasks();
let filter = 'all';
let sort = 'manual';
let search = '';
let editingId = null;
let draggedId = null;

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    storageMessage.textContent = '';
  } catch {
    storageMessage.textContent = 'Не удалось сохранить задачи в памяти браузера.';
  }
}

function formatDate(date) {
  if (!date) return 'Без срока';
  const [year, month, day] = date.split('-');
  return `${day}.${month}.${year}`;
}

function visibleTasks() {
  const query = search.trim().toLocaleLowerCase('ru');
  const result = tasks.filter(task =>
    (filter === 'all' || (filter === 'active' ? !task.completed : task.completed)) &&
    task.title.toLocaleLowerCase('ru').includes(query)
  );
  if (sort === 'date-asc' || sort === 'date-desc') {
    result.sort((a, b) => {
      if (!a.date) return b.date ? 1 : 0;
      if (!b.date) return -1;
      const comparison = a.date.localeCompare(b.date);
      return sort === 'date-asc' ? comparison : -comparison;
    });
  }
  return result;
}

function moveTask(sourceId, targetId) {
  if (sourceId === targetId) return;
  const sourceIndex = tasks.findIndex(task => task.id === sourceId);
  if (sourceIndex < 0 || !tasks.some(task => task.id === targetId)) return;
  const [task] = tasks.splice(sourceIndex, 1);
  tasks.splice(tasks.findIndex(item => item.id === targetId), 0, task);
  sort = 'manual';
  sortSelect.value = 'manual';
  saveTasks();
  render();
}

const meta = element('meta', { attributes: { charset: 'utf-8' } });
const viewport = element('meta', { attributes: { name: 'viewport', content: 'width=device-width, initial-scale=1' } });
const title = element('title', { text: 'План на день — список задач' });
const stylesheet = element('link', { attributes: { rel: 'stylesheet', href: 'style.css' } });
document.head.append(meta, viewport, title, stylesheet);

const main = element('main', { className: 'app' });
const header = element('header', { className: 'header' });
const eyebrow = element('p', { className: 'eyebrow', text: 'ЛАБОРАТОРНАЯ РАБОТА · TODO' });
const heading = element('h1', { text: 'План на день' });
const subtitle = element('p', { className: 'subtitle', text: 'Записывайте важное, отмечайте сделанное и держите всё под рукой.' });
header.append(eyebrow, heading, subtitle);

const form = element('form', { className: 'add-form', attributes: { 'aria-label': 'Новая задача' } });
const formHeading = element('h2', { text: 'Новая задача' });
const titleLabel = element('label', { className: 'field' });
titleLabel.append(element('span', { text: 'Название' }));
const titleInput = element('input', { attributes: { type: 'text', placeholder: 'Например, подготовиться к семинару', required: '', maxlength: '120' } });
titleLabel.append(titleInput);
const dateLabel = element('label', { className: 'field date-field' });
dateLabel.append(element('span', { text: 'Срок выполнения' }));
const dateInput = element('input', { attributes: { type: 'date' } });
dateLabel.append(dateInput);
const addButton = element('button', { className: 'primary-button', text: 'Добавить задачу', attributes: { type: 'submit' } });
const formRow = element('div', { className: 'form-row' }, [titleLabel, dateLabel, addButton]);
form.append(formHeading, formRow);

const board = element('section', { className: 'board', attributes: { 'aria-labelledby': 'list-heading' } });
const boardHeading = element('h2', { text: 'Мои задачи', attributes: { id: 'list-heading' } });
const count = element('p', { className: 'count', attributes: { 'aria-live': 'polite' } });
const boardTop = element('div', { className: 'board-top' }, [boardHeading, count]);
const searchLabel = element('label', { className: 'field search-field' });
searchLabel.append(element('span', { text: 'Поиск по названию' }));
const searchInput = element('input', { attributes: { type: 'search', placeholder: 'Найти задачу…' } });
searchLabel.append(searchInput);
const filterLabel = element('label', { className: 'field select-field' });
filterLabel.append(element('span', { text: 'Статус' }));
const filterSelect = element('select');
filterSelect.append(
  element('option', { text: 'Все', attributes: { value: 'all' } }),
  element('option', { text: 'Активные', attributes: { value: 'active' } }),
  element('option', { text: 'Выполненные', attributes: { value: 'completed' } })
);
filterLabel.append(filterSelect);
const sortLabel = element('label', { className: 'field select-field' });
sortLabel.append(element('span', { text: 'Порядок' }));
const sortSelect = element('select');
sortSelect.append(
  element('option', { text: 'Мой порядок', attributes: { value: 'manual' } }),
  element('option', { text: 'Сначала ближайшие', attributes: { value: 'date-asc' } }),
  element('option', { text: 'Сначала поздние', attributes: { value: 'date-desc' } })
);
sortLabel.append(sortSelect);
const controls = element('div', { className: 'controls' }, [searchLabel, filterLabel, sortLabel]);
const hint = element('p', { className: 'hint', text: 'Перетаскивайте карточки, чтобы задать свой порядок.' });
const list = element('ul', { className: 'task-list', attributes: { 'aria-label': 'Список задач' } });
const storageMessage = element('p', { className: 'error', attributes: { role: 'alert' } });
board.append(boardTop, controls, hint, list, storageMessage);
main.append(header, form, board);
document.body.prepend(main);

function render() {
  list.replaceChildren();
  const remaining = tasks.filter(task => !task.completed).length;
  count.textContent = `${remaining} осталось · ${tasks.length} всего`;
  const shown = visibleTasks();
  if (shown.length === 0) {
    const message = tasks.length ? 'По вашему запросу задач не найдено.' : 'Пока нет задач. Добавьте первую выше.';
    list.append(element('li', { className: 'empty', text: message }));
    return;
  }

  for (const task of shown) {
    const item = element('li', { className: `task${task.completed ? ' completed' : ''}`, attributes: { draggable: editingId === task.id ? 'false' : 'true' } });
    item.dataset.id = task.id;

    if (editingId === task.id) {
      const editForm = element('form', { className: 'edit-form' });
      const editTitle = element('input', { attributes: { type: 'text', required: '', maxlength: '120', 'aria-label': 'Название задачи' } });
      editTitle.value = task.title;
      const editDate = element('input', { attributes: { type: 'date', 'aria-label': 'Срок выполнения' } });
      editDate.value = task.date;
      const saveButton = element('button', { className: 'small-button accent', text: 'Сохранить', attributes: { type: 'submit' } });
      const cancelButton = element('button', { className: 'small-button', text: 'Отмена', attributes: { type: 'button' } });
      cancelButton.addEventListener('click', () => { editingId = null; render(); });
      editForm.addEventListener('submit', event => {
        event.preventDefault();
        const value = editTitle.value.trim();
        if (!value) { editTitle.focus(); return; }
        task.title = value;
        task.date = editDate.value;
        editingId = null;
        saveTasks();
        render();
      });
      editForm.append(editTitle, editDate, saveButton, cancelButton);
      item.append(editForm);
    } else {
      const checkbox = element('input', { className: 'task-check', attributes: { type: 'checkbox', 'aria-label': `Выполнено: ${task.title}` } });
      checkbox.checked = task.completed;
      checkbox.addEventListener('change', () => { task.completed = checkbox.checked; saveTasks(); render(); });
      const content = element('div', { className: 'task-content' });
      content.append(element('span', { className: 'task-title', text: task.title }), element('time', { className: 'task-date', text: formatDate(task.date) }));
      const actions = element('div', { className: 'task-actions' });
      const editButton = element('button', { className: 'icon-button', text: 'Изменить', attributes: { type: 'button', 'aria-label': `Изменить: ${task.title}` } });
      editButton.addEventListener('click', () => { editingId = task.id; render(); list.querySelector('.edit-form input').focus(); });
      const deleteButton = element('button', { className: 'icon-button danger', text: 'Удалить', attributes: { type: 'button', 'aria-label': `Удалить: ${task.title}` } });
      deleteButton.addEventListener('click', () => { tasks = tasks.filter(item => item.id !== task.id); saveTasks(); render(); });
      actions.append(editButton, deleteButton);
      item.append(checkbox, content, actions);
    }

    item.addEventListener('dragstart', event => {
      draggedId = task.id;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', task.id);
      item.classList.add('dragging');
    });
    item.addEventListener('dragover', event => {
      if (!draggedId || draggedId === task.id) return;
      event.preventDefault();
      item.classList.add('drag-over');
    });
    item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
    item.addEventListener('drop', event => {
      event.preventDefault();
      item.classList.remove('drag-over');
      if (draggedId) moveTask(draggedId, task.id);
      draggedId = null;
    });
    item.addEventListener('dragend', () => {
      draggedId = null;
      item.classList.remove('dragging');
      for (const node of list.querySelectorAll('.drag-over')) node.classList.remove('drag-over');
    });
    list.append(item);
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const value = titleInput.value.trim();
  if (!value) { titleInput.focus(); return; }
  const id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  tasks.push({ id, title: value, date: dateInput.value, completed: false });
  titleInput.value = '';
  dateInput.value = '';
  saveTasks();
  render();
  titleInput.focus();
});
searchInput.addEventListener('input', () => { search = searchInput.value; render(); });
filterSelect.addEventListener('change', () => { filter = filterSelect.value; render(); });
sortSelect.addEventListener('change', () => { sort = sortSelect.value; render(); });
render();
