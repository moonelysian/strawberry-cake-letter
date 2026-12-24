// 마이크로 "후~" 부는 소리를 감지한다. 소리는 녹음하거나 보내지 않고 세기만 본다.

/**
 * @param onBlow 부는 동안 매 프레임 호출된다. 인자는 지난 프레임부터 흐른 ms.
 * @returns 마이크를 끄는 함수. 권한을 거절하거나 마이크가 없으면 reject된다.
 */
export async function listenForBlow(onBlow) {
  const stream = await navigator.mediaDevices.getUserMedia({
    // 잡음 제거가 켜져 있으면 입김 소리가 지워진다.
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const context = new AudioContext();
  await context.resume();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.4;
  context.createMediaStreamSource(stream).connect(analyser);

  const bins = new Uint8Array(analyser.frequencyBinCount);
  const lowBins = Math.ceil(500 / (context.sampleRate / analyser.fftSize)); // 입김은 저음이 세다.
  const startedAt = performance.now();
  let previous = startedAt;
  let noise = 0;
  let samples = 0;
  let loudFor = 0;
  let frame;

  function tick() {
    const now = performance.now();
    const elapsed = Math.min(now - previous, 100);
    previous = now;
    analyser.getByteFrequencyData(bins);
    let level = 0;
    for (let i = 0; i < lowBins; i++) level += bins[i];
    level /= lowBins;

    if (now - startedAt < 400) {
      // 처음 잠깐은 주변 소음을 잰다.
      noise += level;
      samples++;
    } else {
      const threshold = Math.min(Math.max(noise / Math.max(samples, 1) + 40, 110), 175);
      loudFor = level > threshold ? loudFor + elapsed : 0;
      if (loudFor > 150) onBlow(elapsed); // 짧은 "툭" 소리는 무시
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    stream.getTracks().forEach((track) => track.stop());
    context.close();
  };
}
