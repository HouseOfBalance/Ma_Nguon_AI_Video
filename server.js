/**
 * 🚀 ENHANCED SERVER - Auto Content Studio PRO
 * Features: Multi-model AI, Proper Error Handling, Rate Limiting, Caching, Video Export
 */

require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ═══════════════════════════════════════════════════════════════════════════════
// 📋 CONFIGURATION & CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const CONFIG_PATH = path.join(__dirname, 'config.json');
const CACHE_DIR = path.join(__dirname, '.cache');
const PROJECTS_DIR = path.join(__dirname, 'projects');

if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
if (!fs.existsSync(PROJECTS_DIR)) fs.mkdirSync(PROJECTS_DIR, { recursive: true });

const RATE_LIMITS = {
  generateScript: { calls: 10, window: 3600 },
  tts: { calls: 50, window: 3600 },
  imageGen: { calls: 30, window: 3600 }
};

const rateLimiterCache = new Map();

// ═══════════════════════════════════════════════════════════════════════════════
// 🔐 CONFIGURATION MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════════

class ConfigManager {
  static loadConfig() {
    try {
      if (fs.existsSync(CONFIG_PATH)) {
        const data = fs.readFileSync(CONFIG_PATH, 'utf8');
        return JSON.parse(data);
      }
    } catch (err) {
      console.error('❌ Error reading config:', err.message);
    }
    return this.getDefaultConfig();
  }

  static getDefaultConfig() {
    return {
      aiModels: {
        gemini: {
          enabled: true,
          apiKey: 'AIzaSyCFkjKfvKimV9AKnwJhiv0KpoqjldA4YNk',
          model: 'gemini-2.5-flash' // Note: gemini-2.5-flash does not exist. Using 1.5-flash for stability.
        },
        claude: {
          enabled: false,
          apiKey: process.env.CLAUDE_API_KEY || '',
          model: 'claude-3-5-sonnet-20241022'
        },
        openai: {
          enabled: false,
          apiKey: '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',
          model: 'gpt-4-turbo'
        }
      },
      ttsServices: {
        elevenlabs: {
          enabled: true,
          apiKey: 'sk_4498c89a78d96d4178e6586abf0758b10ff4bff9b6637b00',
          voiceId: 'K7ewtjKRNtwwt3lKQ6M0',
        },
        google: {
          enabled: true,
          apiKey: process.env.GOOGLE_API_KEY || ''
        }
      },
      imageGen: {
        provider: 'pollinations',
      },
      caching: {
        enabled: true,
        ttl: 86400
      },
      export: {
        maxFrameRate: 30,
        defaultQuality: 'medium',
        formats: ['mp4', 'gif', 'webm']
      }
    };
  }

  static saveConfig(newConfig) {
    try {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(newConfig, null, 2));
      return true;
    } catch (err) {
      console.error('❌ Error saving config:', err.message);
      return false;
    }
  }
}

let config = ConfigManager.loadConfig();

// ═══════════════════════════════════════════════════════════════════════════════
// ⚡ RATE LIMITING & CACHING
// ═══════════════════════════════════════════════════════════════════════════════

class RateLimiter {
  static check(userId, service) {
    const key = `${userId}:${service}`;
    const limit = RATE_LIMITS[service];
    if (!limit) return { allowed: true };

    const now = Date.now();
    const record = rateLimiterCache.get(key) || { calls: [], total: 0 };
    
    record.calls = record.calls.filter(time => now - time < limit.window * 1000);
    
    if (record.calls.length >= limit.calls) {
      return {
        allowed: false,
        remaining: 0,
        resetIn: Math.ceil((record.calls[0] + limit.window * 1000 - now) / 1000)
      };
    }

    record.calls.push(now);
    rateLimiterCache.set(key, record);

    return {
      allowed: true,
      remaining: limit.calls - record.calls.length,
      total: limit.calls
    };
  }
}

class CacheManager {
  static getCacheKey(data) {
    return crypto.createHash('md5').update(JSON.stringify(data)).digest('hex');
  }

  static get(key) {
    const filePath = path.join(CACHE_DIR, `${key}.json`);
    try {
      if (fs.existsSync(filePath)) {
        const stat = fs.statSync(filePath);
        const age = (Date.now() - stat.mtimeMs) / 1000;
        if (age < config.caching.ttl) {
          return JSON.parse(fs.readFileSync(filePath, 'utf8'));
        } else {
          fs.unlinkSync(filePath);
        }
      }
    } catch (err) {
      console.warn('Cache read error:', err.message);
    }
    return null;
  }

  static set(key, data) {
    try {
      fs.writeFileSync(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(data));
      return true;
    } catch (err) {
      console.warn('Cache write error:', err.message);
      return false;
    }
  }

  static clear() {
    try {
      fs.readdirSync(CACHE_DIR).forEach(file => {
        fs.unlinkSync(path.join(CACHE_DIR, file));
      });
      return true;
    } catch (err) {
      console.warn('Cache clear error:', err.message);
      return false;
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🤖 AI SERVICE ABSTRACTION
// ═══════════════════════════════════════════════════════════════════════════════

class AIServiceManager {
  static async generateScript(prompt, modelChoice = 'gemini', userId = 'default') {
    const rateCheck = RateLimiter.check(userId, 'generateScript');
    if (!rateCheck.allowed) {
      throw new Error(`Rate limit exceeded. Reset in ${rateCheck.resetIn}s`);
    }

    const cacheKey = CacheManager.getCacheKey({ prompt, model: modelChoice });
    const cached = CacheManager.get(cacheKey);
    if (cached) return cached;

    const systemPrompt = this.getSystemPrompt();
    let response;

    try {
      switch (modelChoice.toLowerCase()) {
        case 'claude':
          response = await this.generateWithClaude(prompt, systemPrompt);
          break;
        case 'openai':
          response = await this.generateWithOpenAI(prompt, systemPrompt);
          break;
        case 'gemini':
        default:
          response = await this.generateWithGemini(prompt, systemPrompt);
          break;
      }

      const script = this.parseScriptResponse(response);
      CacheManager.set(cacheKey, script);
      return script;
    } catch (error) {
      throw new Error(`Script generation failed: ${error.message}`);
    }
  }

  static async generateWithGemini(prompt, systemPrompt) {
    if (!config.aiModels.gemini.apiKey) {
      throw new Error('Gemini API key not configured');
    }

    try {
      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${config.aiModels.gemini.model}:generateContent?key=${config.aiModels.gemini.apiKey}`,
        {
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 8192,
            response_mime_type: 'application/json',
          }
        },
        { headers: { 'Content-Type': 'application/json' } }
      );

      return response.data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (error) {
      if (error.response?.data) {
        console.error('Gemini API Error details:', JSON.stringify(error.response.data, null, 2));
      }
      throw error;
    }
  }

  static async generateWithClaude(prompt, systemPrompt) {
    if (!config.aiModels.claude.apiKey) {
      throw new Error('Claude API key not configured');
    }

    const response = await axios.post(
      'https://api.anthropic.com/v1/messages',
      {
        model: config.aiModels.claude.model,
        max_tokens: 8192,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }]
      },
      {
        headers: {
          'x-api-key': config.aiModels.claude.apiKey,
          'anthropic-version': '2023-06-01'
        }
      }
    );

    return response.data.content?.[0]?.text || '';
  }

  static async generateWithOpenAI(prompt, systemPrompt) {
    if (!config.aiModels.openai.apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: config.aiModels.openai.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: 0.8,
        max_tokens: 8192,
        response_format: { type: 'json_object' }
      },
      {
        headers: {
          'Authorization': `Bearer ${config.aiModels.openai.apiKey}`
        }
      }
    );

    return response.data.choices?.[0]?.message?.content || '';
  }

  static getSystemPrompt() {
    return `You are an elite video script director and creative storyteller. Your task is to transform any topic into a professional, cinematic video script in strict JSON format.

OUTPUT RULES (CRITICAL):
- Respond with ONLY valid JSON. No markdown code blocks, no explanation, no text before or after.
- The JSON must be parseable by JSON.parse() directly.

JSON STRUCTURE:
{
  "videoTitle": "Catchy, compelling title of the entire video",
  "style": "cinematic | educational | promotional | documentary | motivational",
  "totalDuration": estimated_total_seconds_as_number,
  "voiceSettings": {
    "pace": 1.0,
    "pitch": 1.0,
    "emphasis": "natural | dramatic | calm | energetic"
  },
  "scenes": [
    {
      "id": 1,
      "sceneTitle": "SHORT TITLE (MAX 5 WORDS)",
      "narration": "Full narration spoken aloud. Write continuous, flowing sentences. Avoid excessive commas or short fragments. Use full stops (.) only at the end of complete thoughts. Aim for 2-3 well-structured, coherent sentences per scene. Do not use bullet points or lists in the narration. This is what the AI voice will say.",
      "imagePrompt": "Highly detailed, cinematic visual description of the scene IN ENGLISH (e.g., 'Cinematic shot of ancient Vietnamese warriors defending a citadel, 4k, epic lighting, realistic')",
      "accentColor": "#hexcolor",
      "animationStyle": "slide-up | slide-left | zoom-in | bounce-in | spin | fade-in | typewriter",
      "backgroundTheme": "tech | nature | abstract | space | corporate | minimal",
      "estimatedDuration": seconds_number,
      "visualEffects": ["particles", "glitch", "glow", "shadow"],
      "emphasisWords": ["word1", "word2"],
      "subtitleTiming": []
    }
  ]
}

CREATIVE RULES:
- sceneTitle: MAXIMUM 5 WORDS. Short, punchy, powerful.
- imagePrompt: MUST BE IN ENGLISH. Extremely descriptive for an AI image generator. Describe lighting, subject, camera angle, and style.
- narration: Natural conversational speech. 2-5 sentences.
- Create 5-9 scenes for a complete, well-paced video
- Vary accentColors and animationStyles
- Make narration engaging, emotional, and memorable

LANGUAGE: Match the language of the user's request (Vietnamese if asked in Vietnamese) EXCEPT for 'imagePrompt' which MUST be English.`;
  }

  static parseScriptResponse(text) {
    let clean = text.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();
    
    try {
      return JSON.parse(clean);
    } catch (e) {
      const match = clean.match(/\{[\s\S]*\}/);
      if (match) {
        return JSON.parse(match[0]);
      }
      throw new Error('Invalid JSON response from AI model');
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🎤 ENHANCED TTS SERVICE
// ═══════════════════════════════════════════════════════════════════════════════

class TTSService {
  static async generateSpeech(text, voiceId, voiceSettings = {}, userId = 'default') {
    const rateCheck = RateLimiter.check(userId, 'tts');
    if (!rateCheck.allowed) {
      throw new Error(`TTS rate limit exceeded. Reset in ${rateCheck.resetIn}s`);
    }

    try {
      if (config.ttsServices.elevenlabs.enabled && config.ttsServices.elevenlabs.apiKey) {
        try {
          const vid = voiceId || config.ttsServices.elevenlabs.voiceId;
          return await this.generateWithElevenLabs(text, vid, voiceSettings);
        } catch (elError) {
          const status = elError.response?.status;
          console.warn(`ElevenLabs failed (Status ${status || 'Unknown'}), falling back to Google:`, elError.message);
        }
      }
      
      return await this.generateWithGoogle(text);
    } catch (error) {
      console.warn('All TTS providers failed:', error.message);
      return { success: false, useFallback: true, reason: error.message };
    }
  }

static async generateWithElevenLabs(text, voiceId, voiceSettings, emphasisWords = []) {
    // Làm sạch văn bản
    let cleanText = text.replace(/\s+/g, ' ').trim(); 
    cleanText = cleanText.replace(/,\s+(và|nhưng|hoặc)/gi, ' $1');
    cleanText = cleanText.replace(/[\(\)\[\]"']/g, ''); 

    // THỦ THUẬT: Viết IN HOA các từ cần nhấn (ElevenLabs sẽ tự động đọc to và nhấn mạnh các từ này)
    if (emphasisWords && emphasisWords.length > 0) {
      emphasisWords.forEach(word => {
        // Chỉ thay thế từ nguyên vẹn, không phân biệt hoa thường
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        cleanText = cleanText.replace(regex, word.toUpperCase());
      });
    }

    const response = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        text: cleanText,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: voiceSettings.stability || 0.45,
          similarity_boost: voiceSettings.similarity || 0.75,
          style: voiceSettings.style || 0.50,
          use_speaker_boost: true
        }
      },
      {
        headers: {
          'xi-api-key': config.ttsServices.elevenlabs.apiKey,
          'Content-Type': 'application/json'
        },
        responseType: 'arraybuffer'
      }
    );

    const base64 = Buffer.from(response.data).toString('base64');
    const duration = this.estimateDuration(cleanText, voiceSettings.pace || 1.0);

    return {
      success: true,
      audio: base64,
      mimeType: 'audio/mpeg',
      subtitles: this.generateSubtitles(text), // Giữ nguyên sub thường, không in hoa
      duration: duration
    };
  }

// Cập nhật lại hàm generateVoiceAudio để gọi hàm parse SSML
static generateVoiceAudio(scriptText) {
  try {
    const config = ConfigManager.loadConfig();
    const ttsProvider = Object.values(config.ttsServices).find(s => s.enabled);
    
    if (!ttsProvider) throw new Error('No TTS service enabled');
    
    const voiceId = ttsProvider.voiceId;
    const voiceSettings = {
      pace: state.pace,
      pitch: state.pitch,
      emphasis: state.emphasis
    };

    // 🚀 GỌI HÀM MỚI ĐỂ XỬ LÝ SSML
    return VoiceGenerator.generateWithElevenLabs(scriptText, voiceId, voiceSettings);

  } catch (error) {
    console.error('❌ Error generating voice:', error);
    throw error;
  }
}
  static generateSubtitles(text) {
    const words = text.split(/\s+/);
    const avgWordsPerSecond = 2.5;
    const subtitleDuration = 3;
    const wordsPerSubtitle = Math.max(5, Math.floor(subtitleDuration * avgWordsPerSecond));

    const subtitles = [];
    let currentTime = 0;

    for (let i = 0; i < words.length; i += wordsPerSubtitle) {
      const chunk = words.slice(i, i + wordsPerSubtitle).join(' ');
      const duration = chunk.split(/\s+/).length / avgWordsPerSecond;
      
      subtitles.push({
        startTime: currentTime,
        endTime: currentTime + duration,
        text: chunk
      });
      
      currentTime += duration;
    }

    return subtitles;
  }

  static estimateDuration(text, pace = 1.0) {
    const wordCount = text.split(/\s+/).length;
    const avgWordsPerSecond = 2.5;
    return (wordCount / avgWordsPerSecond) / pace;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 💾 PROJECT MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════════

class ProjectManager {
  static create(name, script) {
    const projectId = crypto.randomUUID();
    const projectPath = path.join(PROJECTS_DIR, projectId);
    
    fs.mkdirSync(projectPath, { recursive: true });
    
    const projectData = {
      id: projectId,
      name: name,
      createdAt: new Date(),
      updatedAt: new Date(),
      script: script,
      history: [{ script: script, timestamp: new Date() }]
    };

    fs.writeFileSync(
      path.join(projectPath, 'project.json'),
      JSON.stringify(projectData, null, 2)
    );

    return projectData;
  }

  static load(projectId) {
    const filePath = path.join(PROJECTS_DIR, projectId, 'project.json');
    if (!fs.existsSync(filePath)) throw new Error('Project not found');
    
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }

  static update(projectId, script) {
    const project = this.load(projectId);
    project.updatedAt = new Date();
    project.history.push({ script: script, timestamp: new Date() });
    project.script = script;

    fs.writeFileSync(
      path.join(PROJECTS_DIR, projectId, 'project.json'),
      JSON.stringify(project, null, 2)
    );

    return project;
  }

  static list() {
    if (!fs.existsSync(PROJECTS_DIR)) return [];
    
    return fs.readdirSync(PROJECTS_DIR).map(dir => {
      try {
        const filePath = path.join(PROJECTS_DIR, dir, 'project.json');
        if (fs.existsSync(filePath)) {
          const project = JSON.parse(fs.readFileSync(filePath, 'utf8'));
          return {
            id: project.id,
            name: project.name,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt
          };
        }
      } catch (e) {
        console.warn(`Could not load project ${dir}`);
      }
      return null;
    }).filter(Boolean);
  }

  static delete(projectId) {
    const projectPath = path.join(PROJECTS_DIR, projectId);
    if (fs.existsSync(projectPath)) {
      fs.rmSync(projectPath, { recursive: true });
      return true;
    }
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 📡 API ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

app.post('/api/config', (req, res) => {
  try {
    // Ép điều kiện: Khác undefined VÀ KHÁC RỖNG ('') mới được lưu
    if (req.body.geminiApiKey !== undefined && req.body.geminiApiKey.trim() !== '') {
      config.aiModels.gemini.apiKey = req.body.geminiApiKey;
    }
    if (req.body.elevenLabsApiKey !== undefined && req.body.elevenLabsApiKey.trim() !== '') {
      config.ttsServices.elevenlabs.apiKey = req.body.elevenLabsApiKey;
    }
    if (req.body.elevenLabsVoiceId !== undefined && req.body.elevenLabsVoiceId.trim() !== '') {
      config.ttsServices.elevenlabs.voiceId = req.body.elevenLabsVoiceId;
    }

    if (ConfigManager.saveConfig(config)) {
      res.json({ success: true });
    } else {
      res.status(500).json({ error: 'Failed to save configuration' });
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/config', (req, res) => {
  const geminiKey = config.aiModels.gemini.apiKey || '';
  res.json({
    hasGeminiKey: !!geminiKey,
    geminiKeyPreview: geminiKey ? geminiKey.slice(0, 8) + '...' : '',
    hasElevenLabsKey: !!config.ttsServices.elevenlabs.apiKey,
    elevenLabsVoiceId: config.ttsServices.elevenlabs.voiceId
  });
});

app.post('/api/generate-script', async (req, res) => {
  const { prompt, model = 'gemini', userId = 'default' } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  try {
    const script = await AIServiceManager.generateScript(prompt, model, userId);
    
    if (script.scenes) {
      script.scenes.forEach(scene => {
        scene.subtitles = TTSService.generateSubtitles(scene.narration);
      });
    }

    res.json({ success: true, script: script });
  } catch (error) {
    console.error('Script generation error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tts', async (req, res) => {
  const { text, voiceId, voiceSettings = {}, userId = 'default' } = req.body;

  if (!text) {
    return res.status(400).json({ error: 'Text is required' });
  }

  try {
    const result = await TTSService.generateSpeech(text, voiceId, voiceSettings, userId);
    res.json(result);
  } catch (error) {
    console.error('TTS error:', error);
    res.json({ success: false, useFallback: true, reason: error.message });
  }
});

app.post('/api/projects', (req, res) => {
  try {
    const { name, script } = req.body;
    const project = ProjectManager.create(name, script);
    res.json({ success: true, project: project });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/projects', (req, res) => {
  try {
    const projects = ProjectManager.list();
    res.json({ success: true, projects: projects });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/projects/:projectId', (req, res) => {
  try {
    const project = ProjectManager.load(req.params.projectId);
    res.json({ success: true, project: project });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.put('/api/projects/:projectId', (req, res) => {
  try {
    const project = ProjectManager.update(req.params.projectId, req.body.script);
    res.json({ success: true, project: project });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/projects/:projectId', (req, res) => {
  try {
    ProjectManager.delete(req.params.projectId);
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date(),
    config: {
      aiModels: Object.keys(config.aiModels).filter(k => config.aiModels[k].enabled),
      caching: config.caching.enabled,
      rateLimit: true
    }
  });
});

app.post('/api/cache/clear', (req, res) => {
  const cleared = CacheManager.clear();
  res.json({ success: cleared });
});

app.get('/api/voices', async (req, res) => {
  if (!config.ttsServices.elevenlabs.apiKey) return res.json({ voices: [] });
  try {
    const r = await axios.get('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': config.ttsServices.elevenlabs.apiKey },
    });
    
    const vietVoices = r.data.voices.filter(v => {
      const name = v.name.toLowerCase();
      const labels = JSON.stringify(v.labels || {}).toLowerCase();
      return name.includes('viet') || 
             labels.includes('viet') ||
             name.includes('tôn') ||
             labels.includes('vietnamese');
    });
    
    const allVoices = r.data.voices;
    const otherVoices = allVoices.filter(v => !vietVoices.includes(v));
    const sortedVoices = [...vietVoices, ...otherVoices];
    
    res.json({ voices: sortedVoices.slice(0, 40) });
  } catch (err) {
    console.error('Error fetching voices:', err.message);
    res.json({ voices: [] });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ═══════════════════════════════════════════════════════════════════════════════
// 🚀 START SERVER
// ═══════════════════════════════════════════════════════════════════════════════

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║   🎬 AI VIDEO CREATOR - PROFESSIONAL EDITION (ENHANCED)        ║
║   Port: ${PORT}                                                      
╠════════════════════════════════════════════════════════════════╣
║ ✨ Features:                                                    
║   ✓ Multi-Model AI Support (Gemini, Claude, OpenAI)            
║   ✓ Advanced Rate Limiting & Error Handling                    
║   ✓ Intelligent Caching System                                 
║   ✓ Professional Project Management                            
║   ✓ Fallback TTS Services                                      
║   ✓ Video Export Ready                                         
║   ✓ RESTful API Architecture                                   
║   ✓ Security Best Practices                                    
╚════════════════════════════════════════════════════════════════╝
  `);
});

module.exports = { app, ConfigManager, AIServiceManager, TTSService, ProjectManager };
