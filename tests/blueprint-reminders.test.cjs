const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const modules = import('../blueprint-reminders.mjs');

test('reminders use scheduled weekdays, local wall time, and no defaults for older records', async () => {
  const {reminderRequests} = await modules;
  const now = new Date(2027, 0, 4, 8); // Monday after the habit alert.
  const planner = {
    habits: [
      {id: 'push/ups', title: 'Pushups', schedule: [5, 1, 3, 3], reminderTime: '07:00'},
      {id: 'unscheduled', schedule: [], reminderTime: '07:00'},
      {id: 'old', schedule: [1]}
    ],
    tasks: [{id: 'old', dueDate: '2027-01-08'}],
    designWeekReminder: {weekday: 0, time: '18:00'}
  };
  const results = reminderRequests(planner, now);
  assert.deepEqual(results.map(row => [row.kind, row.weekday, row.time]),
    [['habit', 4, '07:00'], ['habit', 6, '07:00'], ['week', 1, '18:00'], ['habit', 2, '07:00']]);
  assert.deepEqual(results.map(row => new Date(row.next).getDate()), [6, 8, 10, 11]);
  assert.ok(results[0].id.includes('push%2Fups'));
  assert.deepEqual(reminderRequests(planner, now), results);
});

test('one-shot task edits keep identity and completion, deletion and clearing remove requests', async () => {
  const {reminderRequests} = await modules;
  const now = new Date(2027, 0, 4, 8);
  const task = {id: 't', title: 'Homework', dueDate: '2027-01-08', reminderAt: '2027-01-07T19:20'};
  assert.equal(reminderRequests({tasks: [task]}, now)[0].date, '2027-01-07');
  const id = reminderRequests({tasks: [task]}, now)[0].id;
  task.reminderAt = '2027-01-06T21:25';
  assert.deepEqual(reminderRequests({tasks: [task]}, now).map(row => [row.id, row.date, row.time]), [[id, '2027-01-06', '21:25']]);
  assert.deepEqual(reminderRequests({tasks: [{...task, done: true}]}, now), []);
  assert.deepEqual(reminderRequests({tasks: []}, now), []);
  assert.deepEqual(reminderRequests({tasks: [{...task, reminderAt: ''}]}, now), []);
  assert.deepEqual(reminderRequests({tasks: [{...task, reminderAt: '2027-01-03T15:00'}]}, now), []);
});

test('time zone and DST changes preserve calendar dates and local hours', () => {
  const url = pathToFileURL(path.resolve(__dirname, '../blueprint-reminders.mjs')).href;
  const code = [
    'import {localTaskDate, nextWeekday} from ' + JSON.stringify(url),
    "console.log(JSON.stringify([localTaskDate('2027-01-07T19:20').toISOString(),",
    'nextWeekday(0, "07:00", new Date(2027,2,13,12)).toISOString(),',
    'localTaskDate("2027-03-14T02:30")]));'
  ].join('\n');
  const result = zone => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code],
    {encoding: 'utf8', env: {...process.env, TZ: zone}}));
  assert.deepEqual(result('America/Denver'), ['2027-01-08T02:20:00.000Z', '2027-03-14T13:00:00.000Z', null]);
  assert.deepEqual(result('America/New_York'), ['2027-01-08T00:20:00.000Z', '2027-03-14T11:00:00.000Z', null]);
});

test('tap routing uses the exact task, notification day for habits, and the weekly draft entry point', async () => {
  const {routeReminderTap} = await modules;
  const routes = [];
  const navigation = {
    task: id => routes.push(['task', id]),
    habit: (id, date) => routes.push(['habit', id, date]),
    week: () => routes.push(['week'])
  };
  const planner = {tasks: [{id: 7}, {id: 8}], habits: [{id: 'exercise', schedule: [1, 3, 5]}]};
  const today = '2027-01-07';
  assert.equal(routeReminderTap({kind: 'task', itemId: '8'}, planner, navigation, today), true);
  assert.equal(routeReminderTap({kind: 'task', itemId: '9'}, planner, navigation, today), false);
  assert.equal(routeReminderTap({kind: 'habit', itemId: 'exercise', date: '2027-01-06'}, planner, navigation, today), true);
  assert.equal(routeReminderTap({kind: 'week'}, planner, navigation, today), true);
  assert.deepEqual(routes, [['task', '8'], ['habit', 'exercise', '2027-01-06'], ['week']]);
});
