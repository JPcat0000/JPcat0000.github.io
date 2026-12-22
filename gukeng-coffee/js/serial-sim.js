/**
 * Digital Twin Sensor Simulator, Web Audio Sound Engine,
 * Mobile Gyroscope (DeviceOrientation), and Web Serial API bridge for Arduino.
 */
window.GukengSensors = (function () {
  let audioCtx = null;
  let muted = false;
  let serialPort = null;
  let serialConnected = false;

  const telemetry = {
    stage: 1,
    tiltDeg: 0,
    gyroSpeed: 0,
    bottleId: 0, // 0=none, 1=水洗, 2=日曬, 3=蜜處理
    gesture: 'IDLE',
    source: 'SIMULATOR',
  };

  const listeners = new Set();

  function emit(packet) {
    Object.assign(telemetry, packet);
    listeners.forEach((fn) => fn({ ...telemetry }));
  }

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq, duration = 0.12, type = 'sine', gainVal = 0.08) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(gainVal, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function playNoise(duration = 0.08, gainVal = 0.04) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start();
  }

  async function connectWebSerial(onLog) {
    if (!('serial' in navigator)) {
      onLog?.('此瀏覽器不支援 Web Serial API（請使用桌面版 Chrome / Edge）');
      return false;
    }
    try {
      serialPort = await navigator.serial.requestPort();
      await serialPort.open({ baudRate: 115200 });
      serialConnected = true;
      onLog?.('已連線實體 Arduino (115200 baud)');
      readSerialLoop(onLog);
      return true;
    } catch (err) {
      onLog?.('Web Serial 連線取消或失敗：' + err.message);
      return false;
    }
  }

  async function readSerialLoop(onLog) {
    const decoder = new TextDecoderStream();
    serialPort.readable.pipeTo(decoder.writable);
    const reader = decoder.readable.getReader();
    let buf = '';
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split('\n');
        buf = lines.pop();
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const data = JSON.parse(trimmed);
            emit({
              tiltDeg: Number(data.tilt ?? telemetry.tiltDeg),
              gyroSpeed: Number(data.gyro ?? telemetry.gyroSpeed),
              bottleId: Number(data.bottle ?? telemetry.bottleId),
              source: 'ARDUINO_SERIAL',
            });
            onLog?.('RX: ' + trimmed);
          } catch {
            onLog?.('RAW: ' + trimmed);
          }
        }
      }
    } catch (e) {
      serialConnected = false;
      onLog?.('Serial 讀取中斷：' + e.message);
    }
  }

  function enableGyro(onStatus) {
    if (typeof DeviceOrientationEvent === 'undefined') {
      onStatus?.('此裝置不支援陀螺儀');
      return;
    }
    const startListen = () => {
      window.addEventListener('deviceorientation', (e) => {
        const beta = Math.max(0, Math.min(85, Math.round(Math.abs(e.gamma || 0) * 1.4)));
        emit({ tiltDeg: beta, source: 'MOBILE_GYRO' });
      });
      onStatus?.('已啟用手機陀螺儀（左右傾斜手機即可倒水）');
    };
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission()
        .then((res) => (res === 'granted' ? startListen() : onStatus?.('陀螺儀權限被拒絕')))
        .catch(() => onStatus?.('無法取得陀螺儀權限'));
    } else {
      startListen();
    }
  }

  return {
    telemetry,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    emit,
    setMuted(m) { muted = m; },
    isMuted() { return muted; },
    sfxPick() { playTone(580, 0.09, 'triangle', 0.09); setTimeout(() => playTone(820, 0.1, 'sine', 0.07), 50); },
    sfxCrack() { playNoise(0.05, 0.06); },
    sfxPour() { playNoise(0.14, 0.025); },
    sfxComplete() {
      playTone(523, 0.14, 'triangle', 0.08);
      setTimeout(() => playTone(659, 0.14, 'triangle', 0.08), 110);
      setTimeout(() => playTone(784, 0.24, 'triangle', 0.09), 220);
    },
    connectWebSerial,
    enableGyro,
    isSerialConnected() { return serialConnected; },
  };
})();
