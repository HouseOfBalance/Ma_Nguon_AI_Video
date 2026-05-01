/**
 * 🎬 UPGRADED AI Video Creator - Main Application
 * Features: Voice settings, subtitle sync, SSML emphasis, enhanced rendering, AI Images
 */

// Initialize State Manager
const state = new StateManager({
  maxHistorySize: 50,
  autoSaveInterval: 30000,
  projectId: 'default_project'
});

// Global references
let renderer = null;
let currentAudio = null;
let audioStartTime = 0;

// ─── INITIALIZATION ───────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  console.log('🎬 AI Video Creator v2.0 UPGRADED - Initializing...');
  
  const canvas = document.getElementById('videoCanvas'); 
  if (canvas) {
    renderer = new VideoRenderer(canvas); 
  }

  await loadSavedConfig();
  loadVoices();
  setupEventListeners();

  console.log('✨ Ready! Generate a script to begin');
});

function setupEventListeners() {
  const pacingSlider = document.getElementById('pacingSlider');
  const pitchSlider = document.getElementById('pitchSlider');

  if (pacingSlider) {
    pacingSlider.addEventListener('input', (e) => {
      const display = document.getElementById('pacingValue');
      if (display) display.textContent = e.target.value + 'x';
    });
  }

  if (pitchSlider) {
    pitchSlider.addEventListener('input', (e) => {
      const display = document.getElementById('pitchValue');
      if (display) display.textContent = e.target.value;
    });
  }

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
      const targetContent = document.getElementById('tab-' + tabId);
      if (targetContent) targetContent.classList.add('active');
      window.activeTab = tabId;
    });
  });
}

// ─── CONFIGURATION ────────────────────────────────────────────────────────────

async function loadSavedConfig() {
  try {
    const response = await fetch('/api/config');
    const data = await response.json();

    const geminiInput = document.getElementById('geminiKeyInput');
    const elevenInput = document.getElementById('elevenLabsKeyInput');
    const voiceInput = document.getElementById('voiceSelect');

    if (data.hasGeminiKey && geminiInput) {
      geminiInput.placeholder = `Saved (${data.geminiKeyPreview})`;
    }
    if (data.hasElevenLabsKey && elevenInput) {
      elevenInput.placeholder = 'Saved ✓';
    }
    if (data.elevenLabsVoiceId && voiceInput) {
      voiceInput.value = data.elevenLabsVoiceId;
    }
  } catch (err) {
    console.warn('Could not load config:', err);
  }
}

async function saveConfig() {
  const geminiKey = document.getElementById('geminiKeyInput')?.value?.trim();
  const elevenKey = document.getElementById('elevenLabsKeyInput')?.value?.trim();
  const voiceId = document.getElementById('voiceSelect')?.value?.trim();

  try {
    const response = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        geminiApiKey: geminiKey,
        elevenLabsApiKey: elevenKey,
        elevenLabsVoiceId: voiceId
      })
    });

    if (response.ok) {
      showStatus('✅ Configuration saved successfully!', 'success');
      await loadSavedConfig();
      loadVoices();
    } else {
      showStatus('❌ Failed to save configuration', 'error');
    }
  } catch (err) {
    showStatus('❌ Error: ' + err.message, 'error');
  }
}

// ─── SCRIPT GENERATION ────────────────────────────────────────────────────────

async function generateScript() {
  const prompt = document.getElementById('videoPrompt')?.value?.trim();
  if (!prompt) {
    showStatus('❌ Please enter a video description', 'error');
    return;
  }

  const generateBtn = document.getElementById('generateScriptBtn');
  const originalText = generateBtn.innerHTML;
  generateBtn.disabled = true;
  generateBtn.innerHTML = '⏳ Generating...';

  try {
    showStatus('🤖 Generating script with Gemini AI...', 'info');

    const response = await fetch('/api/generate-script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to generate script');
    }

    const data = await response.json();
    state.updateScript(data.script);

    showStatus('✅ Script generated! Now generating audio...', 'success');
    
    const overlay = document.getElementById('canvasOverlay');
    if (overlay) overlay.classList.add('hidden');

    await generateVoiceAudio();
    await generateImages();

    displayScript(state.present.script);
    
    const playBtn = document.getElementById('playStopBtn');
    if (playBtn) playBtn.disabled = false;

  } catch (err) {
    showStatus('❌ Error: ' + err.message, 'error');
  } finally {
    generateBtn.disabled = false;
    generateBtn.innerHTML = originalText;
    if (window.lucide) lucide.createIcons();
  }
}

async function generateFreeVideo() {
  const prompt = document.getElementById('videoPrompt')?.value?.trim();
  if (!prompt) {
    showStatus('❌ Please enter a video description', 'error');
    return;
  }

  const generateBtn = document.getElementById('generateScriptBtn');
  const originalText = generateBtn.innerHTML;
  generateBtn.disabled = true;
  generateBtn.innerHTML = '⏳ Generating...';

  try {
    const freeScript = generateSimpleScript(prompt);
    state.updateScript(freeScript);

    showStatus('✅ Free script created! Using Web Speech API for audio...', 'success');

    const overlay = document.getElementById('canvasOverlay');
    if (overlay) overlay.classList.add('hidden');

    displayScript(state.present.script);
    
    const playBtn = document.getElementById('playStopBtn');
    if (playBtn) playBtn.disabled = false;

  } catch (err) {
    showStatus('❌ Error: ' + err.message, 'error');
  } finally {
    generateBtn.disabled = false;
    generateBtn.innerHTML = originalText;
    if (window.lucide) lucide.createIcons();
  }
}

function generateSimpleScript(prompt) {
  return {
    videoTitle: prompt.substring(0, 50),
    style: 'motivational',
    totalDuration: 30,
    voiceSettings: {
      pace: 1.0,
      pitch: 1.0,
      emphasis: 'natural'
    },
    scenes: [
      {
        id: 1,
        sceneTitle: 'Introduction',
        narration: 'Welcome to this video about ' + prompt,
        accentColor: '#00d4ff',
        animationStyle: 'fade-in',
        backgroundTheme: 'tech',
        estimatedDuration: 10,
        visualEffects: [],
        emphasisWords: [],
        subtitles: generateSubtitles('Welcome to this video about ' + prompt)
      },
      {
        id: 2,
        sceneTitle: 'Main Content',
        narration: 'Let us explore the key points about this topic and understand its importance.',
        accentColor: '#7c3aed',
        animationStyle: 'slide-up',
        backgroundTheme: 'abstract',
        estimatedDuration: 10,
        visualEffects: ['glow'],
        emphasisWords: ['important', 'understand'],
        subtitles: generateSubtitles('Let us explore the key points about this topic and understand its importance.')
      }
    ]
  };
}

function generateSubtitles(text) {
  const words = text.split(/\s+/);
  const avgWordsPerSecond = 2.5;
  const subtitleDuration = 3;
  const wordsPerSubtitle = Math.max(5, Math.floor(subtitleDuration * avgWordsPerSecond));

  let subtitles = [];
  let currentTime = 0;

  for (let i = 0; i < words.length; i += wordsPerSubtitle) {
    const chunk = words.slice(i, i + wordsPerSubtitle).join(' ');
    const duration = (chunk.split(/\s+/).length / avgWordsPerSecond);
    
    subtitles.push({
      startTime: currentTime,
      endTime: currentTime + duration,
      text: chunk
    });
    
    currentTime += duration;
  }

  return subtitles;
}

function displayScript(script) {
  const container = document.getElementById('logPanel'); 
  if (!container) return;
  container.style.display = 'block';
  
  let html = `
    <div style="margin-bottom: 20px;">
      <h3 style="color: #00d4ff; margin: 0;">📺 ${script.videoTitle}</h3>
      <p style="color: #aaa; font-size: 14px; margin: 5px 0;">Style: ${script.style} | Duration: ${script.totalDuration}s</p>
    </div>
  `;

  script.scenes.forEach((scene, idx) => {
    html += `
      <div style="margin-bottom: 15px; padding: 12px; background: rgba(0, 212, 255, 0.03); border-radius: 5px; border-left: 3px solid ${scene.accentColor};">
        <h4 style="color: ${scene.accentColor}; margin: 0;">Scene ${scene.id}: ${scene.sceneTitle}</h4>
        <p style="color: #ddd; margin: 8px 0; font-size: 14px;">${scene.narration}</p>
      </div>
    `;
  });

  container.innerHTML = html;
}

// ─── VOICE AUDIO GENERATION ──────────────────────────────────────────────────

async function generateVoiceAudio() {
  if (!state.present.script) return;

  const voiceSettings = getVoiceSettings();
  
  for (const scene of state.present.script.scenes) {
    try {
      showStatus(`🎙️ Generating audio for: ${scene.sceneTitle}...`, 'info');

      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: scene.narration,
          voiceId: document.getElementById('voiceSelect')?.value,
          voiceSettings: voiceSettings,
          emphasisWords: scene.emphasisWords || []
        })
      });

      const data = await response.json();

      if (data.success && data.audio) {
        scene.audioData = data.audio;
        scene.audioDuration = data.duration;
        scene.subtitles = data.subtitles;
      }
    } catch (err) {
      console.warn('Could not generate audio for scene:', err);
    }
  }

  showStatus('✅ Audio generation complete!', 'success');
}

function getVoiceSettings() {
  return {
    pace: parseFloat(document.getElementById('pacingSlider')?.value) || 1.0,
    pitch: parseFloat(document.getElementById('pitchSlider')?.value) || 1.0,
    emphasis: 'natural',
    
    // Giảm Stability xuống để AI dám "phá cách" và đọc có cảm xúc hơn
    stability: 0.45,
    
    // Tăng Similarity để giữ nguyên vẹn chất giọng gốc
    similarity: 0.75,
    
    // TĂNG MẠNH Style Exaggeration để AI luyến láy và nhấn nhá rõ rệt
    style: 0.50 
  };
}

// ─── IMAGE GENERATION ──────────────────────────────────────────────────────────

async function generateImages() {
  if (!state.present.script) return;
  showStatus('🖼️ Đang tạo hình ảnh minh hoạ bằng AI...', 'info');

  const imagePromises = state.present.script.scenes.map(async (scene) => {
    if (scene.imagePrompt) {
      const encodedPrompt = encodeURIComponent(scene.imagePrompt + ", highly detailed, cinematic lighting, 8k resolution, photorealistic");
      const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1280&height=720&nologo=true`;
      
      scene.imageUrl = url;
      
      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        await new Promise((resolve, reject) => {
          img.onload = () => {
            scene.imageObj = img;
            resolve();
          };
          img.onerror = reject;
          img.src = url;
        });
      } catch (e) {
        console.warn(`Could not load image for scene ${scene.id}`);
      }
    }
  });

  await Promise.all(imagePromises);
  showStatus('✅ Đã tải xong hình ảnh minh hoạ!', 'success');
}

// ─── VIDEO PLAYBACK ──────────────────────────────────────────────────────────

async function playVideo() {
  if (!state.present.script || !renderer) {
    showStatus('❌ No script loaded. Generate a script first.', 'error');
    return;
  }

  state.updatePlayback({ isPlaying: true });
  renderer.setScenes(state.present.script.scenes);
  
  const playBtn = document.getElementById('playStopBtn');
  const playIcon = document.getElementById('playStopIcon');
  if (playIcon) playIcon.setAttribute('data-lucide', 'square');
  if (window.lucide) lucide.createIcons();

  for (let i = 0; i < state.present.script.scenes.length; i++) {
    if (!state.present.playback.isPlaying) break;
    const scene = state.present.script.scenes[i];
    
    await new Promise(res => {
      renderer.onSceneTitleShown = res;
      renderer.renderScene(i);
    });

    if (scene.audioData) {
      await playSceneAudio(i);
    } else {
      await useSpeechSynthesis(scene.narration);
    }

    await new Promise(res => {
      renderer.onSceneComplete = res;
      renderer.exitScene();
    });
  }

  state.updatePlayback({ isPlaying: false });
  if (playIcon) playIcon.setAttribute('data-lucide', 'play');
  if (window.lucide) lucide.createIcons();
}

function playSceneAudio(sceneIdx) {
  return new Promise((resolve) => {
    const scene = state.present.script.scenes[sceneIdx];
    if (!scene || !scene.audioData) return resolve();

    const audioBytes = atob(scene.audioData);
    const buf = new Uint8Array(audioBytes.length);
    for (let i = 0; i < audioBytes.length; i++) buf[i] = audioBytes.charCodeAt(i);
    const blob = new Blob([buf], { type: 'audio/mpeg' });
    const url = URL.createObjectURL(blob);

    currentAudio = new Audio(url);
    currentAudio.onplay = () => {
      if (renderer) renderer.phaseTime = 0;
    };
    currentAudio.onended = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    currentAudio.play().catch(err => {
      console.warn('Could not play audio:', err);
      useSpeechSynthesis(scene.narration).then(resolve);
    });
  });
}

function useSpeechSynthesis(text) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      showStatus('❌ Speech Synthesis not supported', 'error');
      return resolve();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const settings = getVoiceSettings();
    utterance.rate = settings.pace;
    utterance.lang = 'vi-VN';

    utterance.onstart = () => {
      if (renderer) renderer.phaseTime = 0;
    };
    utterance.onend = resolve;
    
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  });
}

function pauseVideo() {
  state.updatePlayback({ isPlaying: false });
  if (renderer) renderer.stop();
  if (currentAudio) currentAudio.pause();
  speechSynthesis.cancel();
  
  const playIcon = document.getElementById('playStopIcon');
  if (playIcon) playIcon.setAttribute('data-lucide', 'play');
  if (window.lucide) lucide.createIcons();
  
  showStatus('⏸️ Video paused', 'info');
}

function togglePlay() {
  if (state.present.playback.isPlaying) {
    pauseVideo();
  } else {
    playVideo();
  }
}

// ─── UTILITY FUNCTIONS ────────────────────────────────────────────────────────

function showStatus(message, type = 'info') {
  const statusEl = document.getElementById('progressLabel');
  if (!statusEl) {
    console.log(`STATUS [${type}]: ${message}`);
    return;
  }

  const container = document.getElementById('progressSection');
  if (container) container.style.display = 'block';
  
  statusEl.textContent = message;

  const colors = {
    'info': '#a855f7',
    'success': '#10b981',
    'error': '#ef4444'
  };

  statusEl.style.color = colors[type] || colors.info;
}

async function loadVoices() {
  try {
    const sel = document.getElementById('voiceSelect');
    if (!sel) return;
    const currentVal = sel.value;

    showStatus('🔄 Đang tải danh sách giọng đọc...', 'info');

    const r = await fetch('/api/voices');
    const data = await r.json();
    
    if (data.voices && data.voices.length > 0) {
      const defaultGroup = sel.querySelector('optgroup[label="✨ Giọng mặc định"]')?.cloneNode(true);
      sel.innerHTML = '';
      if (defaultGroup) sel.appendChild(defaultGroup);
      
      const vietVoices = [];
      const otherVoices = [];
      
      data.voices.forEach((v) => {
        if (v.voice_id === 'K7ewtjKRNtwwt3lKQ6M0') return;

        const isViet = v.name.toLowerCase().includes('viet') || 
                       v.name.toLowerCase().includes('Tony') ||
                       JSON.stringify(v.labels).toLowerCase().includes('viet');
        
        const option = {
          value: v.voice_id,
          label: `${v.name} ${isViet ? '🇻🇳' : ''}`,
          voice: v
        };
        
        if (isViet) {
          vietVoices.push(option);
        } else {
          otherVoices.push(option);
        }
      });
      
      if (vietVoices.length > 0) {
        const group = document.createElement('optgroup');
        group.label = '🇻🇳 Giọng Việt Nam mới';
        vietVoices.forEach(v => {
          const opt = document.createElement('option');
          opt.value = v.value;
          opt.textContent = v.label;
          group.appendChild(opt);
        });
        sel.appendChild(group);
      }
      
      if (otherVoices.length > 0) {
        const group = document.createElement('optgroup');
        group.label = '🌍 Giọng Quốc tế';
        otherVoices.forEach(v => {
          const opt = document.createElement('option');
          opt.value = v.value;
          opt.textContent = v.label;
          group.appendChild(opt);
        });
        sel.appendChild(group);
      }
      
      const savedVoiceId = localStorage.getItem('favoriteVoiceId');
      if (currentVal && Array.from(sel.options).some(o => o.value === currentVal)) {
        sel.value = currentVal;
      } else if (savedVoiceId && Array.from(sel.options).some(o => o.value === savedVoiceId)) {
        sel.value = savedVoiceId;
      }
      showStatus('✅ Đã cập nhật danh sách giọng', 'success');
    }
  } catch (e) {
    console.warn('Could not load extra voices, using defaults.');
  }
}

function saveFavoriteVoice() {
  const voiceSelect = document.getElementById('voiceSelect');
  const voiceId = voiceSelect?.value;
  const voiceName = voiceSelect?.options[voiceSelect.selectedIndex]?.text;
  
  if (voiceId) {
    localStorage.setItem('favoriteVoiceId', voiceId);
    localStorage.setItem('favoriteVoiceName', voiceName);
    showStatus(`⭐ Đã lưu "${voiceName}" làm mặc định`, 'success');
  }
}

// ─── EXPORT TO WINDOW ─────────────────────────────────────────────────────────

window.saveConfig = saveConfig;
window.handleGenerate = generateScript;
window.generateScript = generateScript;
window.generateFreeVideo = generateFreeVideo;
window.playVideo = playVideo;
window.pauseVideo = pauseVideo;
window.togglePlay = togglePlay;
window.saveFavoriteVoice = saveFavoriteVoice;

// Bind to UI
document.addEventListener('DOMContentLoaded', () => {
    const playBtn = document.getElementById('playStopBtn');
    if (playBtn) playBtn.onclick = togglePlay;
    
    const saveBtn = document.getElementById('saveSettingsBtn');
    if (saveBtn) saveBtn.onclick = saveConfig;

    const testFreeBtn = document.getElementById('testVoiceFreeBtn');
    if (testFreeBtn) {
      testFreeBtn.onclick = () => {
        const text = "Chào mừng bạn đến với Auto Content Studio. Đây là bản nghe thử giọng đọc miễn phí.";
        useSpeechSynthesis(text);
      };
    }

    const testBtn = document.getElementById('testVoiceBtn');
    if (testBtn) {
      testBtn.onclick = async () => {
        const voiceSelect = document.getElementById('voiceSelect');
        const voiceId = voiceSelect?.value;
        const voiceName = voiceSelect?.options[voiceSelect.selectedIndex]?.text || voiceId;
        
        if (!voiceId) return showStatus('❌ Chưa chọn giọng đọc', 'error');
        
        const originalText = testBtn.innerHTML;
        testBtn.disabled = true;
        testBtn.innerHTML = '⏳...';
        
        try {
          showStatus(`🎧 Đang tạo mẫu cho: ${voiceName}`, 'info');
          const response = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: "Xin chào! Đây là giọng đọc chất lượng cao. Bạn có thể sử dụng giọng này để tạo video chuyên nghiệp.",
              voiceId: voiceId,
              voiceSettings: getVoiceSettings()
            })
          });
          const data = await response.json();
          if (data.success && data.audio) {
            const audio = new Audio("data:audio/mpeg;base64," + data.audio);
            audio.play();
            showStatus(`🎵 Đang phát thử: ${voiceName}`, 'success');
          } else {
            let msg = data.reason || 'Kiểm tra credits';
            if (msg.includes('402')) msg = 'Hết ký tự hoặc cần nâng cấp gói';
            showStatus('❌ Lỗi: ' + msg, 'error');
          }
        } catch (err) {
          showStatus('❌ Lỗi kết nối API', 'error');
        } finally {
          testBtn.disabled = false;
          testBtn.innerHTML = originalText;
          if (window.lucide) lucide.createIcons();
        }
      };
    }

    const saveVoiceBtn = document.getElementById('saveVoiceBtn');
    if (saveVoiceBtn) {
      saveVoiceBtn.onclick = saveFavoriteVoice;
    }
});
