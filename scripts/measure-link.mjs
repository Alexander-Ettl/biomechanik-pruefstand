// Der Webserver und seine Abonnenten überleben das Ende des seriellen Monitors.
// Keine Warteschlange: Fahrbefehle dürfen nie in eine neue Sitzung gelangen.
export function measureLink(open) {
  const listeners = [];
  const emit = (line) => { for (const fn of listeners) fn(line); };
  let device = null;
  let connection = 'OFFLINE Arduino anschließen und „Neustart“ wählen.';
  let checking = null;
  let lastReceived = 0;
  let ready = false;
  let receivedLine = false;
  let restarting = false;

  function report(message) {
    connection = message;
    emit(message);
  }

  function disconnected(reason) {
    device = null;
    ready = false;
    checking?.(false);
    report(`OFFLINE ${reason}`);
  }

  function receive(line) {
    if (line.trim()) receivedLine = true;
    if (line.startsWith('STATUS ') && line.includes(' mmpp=') && line.includes(' cpn=')) {
      lastReceived = Date.now();
      if (!ready) {
        ready = true;
        report(`BRIDGE verbunden mit ${device.label}`);
      }
      const fields = new Set(line.split(' '));
      checking?.(fields.has('busy=0') && fields.has('hold=0'));
    }
    if (ready && line.startsWith('D,')) lastReceived = Date.now();
    if (ready || line.startsWith('BandTest')) emit(line);
  }

  // Vor einem manuellen Neustart im verbundenen Zustand frisch abfragen.
  // Auch eine Fahrt aus einem anderen Browserfenster muss den Reset sperren.
  function idle() {
    return new Promise((resolve) => {
      const timer = setTimeout(() => checking(false), 1200);
      checking = (ok) => { clearTimeout(timer); checking = null; resolve(ok); };
      device.write('status');
    });
  }

  async function restart() {
    if (restarting || (device && !ready)) throw new Error('Verbindungsaufbau läuft bereits.');
    restarting = true;
    try {
      if (device) {
        if (!(await idle()) || !device) throw new Error('Kein Neustart: Motor fährt, hält oder antwortet nicht.');
        const old = device;
        device = null;
        ready = false;
        report('CONNECTING');
        await old.close();
      } else {
        report('CONNECTING');
      }
      try {
        const next = open(() => {
          if (device === next) disconnected('USB-Verbindung unterbrochen. Kabel prüfen und „Neustart“ wählen.');
        });
        device = next;
        receivedLine = false;
        lastReceived = Date.now();
        next.onLine((line) => { if (device === next) receive(line); });
      } catch (e) {
        disconnected(e.message);
      }
    } finally {
      restarting = false;
    }
  }

  // Ein abgezogenes Kabel beendet den Monitor nicht auf jedem Betriebssystem.
  // Bleiben Messwerte aus, kann ein STATUS auch einen fehlenden HX711 unterscheiden.
  const watchdog = setInterval(() => {
    if (!device) return;
    const age = Date.now() - lastReceived;
    // Beim Start können Monitor und Bootloader länger brauchen. Während einer
    // Messung bleibt die bisherige Frist für einen Verbindungsabbruch bestehen.
    if (age >= (ready ? 6000 : 12000)) {
      const stale = device;
      const reason = ready
        ? 'BandTest antwortet seit 6 s nicht mehr.'
        : receivedLine
          ? 'Daten empfangen, aber kein BandTest-Status. Board und Sketch prüfen.'
          : 'Seit 12 s keine Daten. Schlitten sichern und entlasten, USB neu einstecken und „Neustart“ wählen.';
      disconnected(`${stale.label} · ${reason}`);
      stale.close();
    } else if (age > 2000) device.write('status');
  }, 1000).unref();

  return {
    get connection() { return connection; },
    get label() { return device?.label ?? 'Arduino getrennt'; },
    onLine: (fn) => listeners.push(fn),
    restart,
    write(text) {
      if (!device || (!['x', '!'].includes(text) && (!ready || restarting))) return false;
      device.write(text);
      return true;
    },
    close() {
      clearInterval(watchdog);
      return device?.close();
    },
  };
}
