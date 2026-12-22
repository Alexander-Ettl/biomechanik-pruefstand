// Ohne Arduino ausführbar mit node --test scripts/measure-link.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { measureLink } from './measure-link.mjs';

function fixture(t) {
  const devices = [];
  const events = [];
  const link = measureLink((disconnect) => {
    const d = {
      label: 'USB' + devices.length,
      sent: [],
      onLine(fn) { this.emit = fn; },
      write(s) { this.sent.push(s); },
      status(busy = 0, hold = 0) { this.emit(`STATUS busy=${busy} hold=${hold} mmpp=0.0025 cpn=10863.1`); },
      close: disconnect,
    };
    devices.push(d);
    return d;
  });
  t.after(() => link.close());
  link.onLine((line) => events.push(line));
  return { link, devices, events };
}

test('Bei USB-Verlust keine alten Befehle oder Daten in der neuen Sitzung', async (t) => {
  const { link, devices, events } = fixture(t);
  await link.restart();
  devices[0].status();
  devices[0].close();
  assert.match(link.connection, /^OFFLINE /);
  assert.equal(link.write('run 400 0 1'), false);
  await link.restart();
  assert.equal(link.write('jog 20'), false);
  devices[1].status();
  devices[0].emit('D,alt');
  devices[0].close();
  assert.equal(events.includes('D,alt'), false);
  assert.equal(link.connection, 'BRIDGE verbunden mit USB1');
  assert.deepEqual(devices[1].sent, []);
});

test('Neustart prüft Fahrt und Haltestrom und lässt STOPP durch', async (t) => {
  const { link, devices } = fixture(t);
  await link.restart();
  const first = devices[0];
  first.status();
  for (const [busy, hold] of [[1, 0], [0, 1]]) {
    const pending = link.restart();
    assert.equal(first.sent.at(-1), 'status');
    assert.equal(link.write('jog 20'), false);
    assert.equal(link.write('x'), true);
    first.status(busy, hold);
    await assert.rejects(pending, /Kein Neustart/);
    assert.equal(devices.length, 1);
  }
  const restart = link.restart();
  await assert.rejects(link.restart(), /bereits/);
  first.status();
  await restart;
  assert.equal(devices.length, 2);
  devices[1].status();
  assert.equal(link.write('status'), true);
});

test('Abziehen während der Statusprüfung bricht den Neustart ab', async (t) => {
  const { link, devices } = fixture(t);
  await link.restart();
  devices[0].status();
  const pending = link.restart();
  devices[0].close();
  await assert.rejects(pending, /Kein Neustart/);
  assert.match(link.connection, /^OFFLINE /);
  assert.equal(devices.length, 1);
});
