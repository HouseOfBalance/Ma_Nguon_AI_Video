/**
 * 🎯 STATE MANAGER - Professional State Management System
 * Features: Undo/Redo, Auto-Save, Project History, Event System
 */

class StateManager {
  constructor(options = {}) {
    // State stack
    this.past = [];
    this.present = this.getInitialState();
    this.future = [];

    // History
    this.history = [];
    this.maxHistorySize = options.maxHistorySize || 50;

    // Configuration
    this.autoSaveInterval = options.autoSaveInterval || 30000; // 30 seconds
    this.enableLocalStorage = options.enableLocalStorage !== false;
    this.projectId = options.projectId || null;

    // Event system
    this.listeners = {};

    // Auto-save
    this.autoSaveTimer = null;
    this.isDirty = false;

    this.initAutoSave();
    this.loadFromStorage();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 📊 STATE DEFINITION
  // ═══════════════════════════════════════════════════════════════════════════

  getInitialState() {
    return {
      // Project metadata
      projectMetadata: {
        id: null,
        name: 'Untitled Project',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        version: 1
      },

      // Current script
      script: {
        videoTitle: '',
        style: 'cinematic',
        totalDuration: 0,
        voiceSettings: {
          pace: 1.0,
          pitch: 1.0,
          emphasis: 'natural'
        },
        scenes: []
      },

      // Playback state
      playback: {
        isPlaying: false,
        currentSceneIndex: 0,
        currentTime: 0,
        duration: 0
      },

      // UI state
      ui: {
        activeTab: 'generator',
        selectedSceneId: null,
        showTimeline: false,
        showPreview: false,
        sidebarCollapsed: false
      },

      // Configuration
      settings: {
        model: 'gemini',
        voiceId: '4HGP1feHKTQ1DJst6Tk8',
        voiceSettings: {
          stability: 0.5,
          similarity: 0.75,
          style: 0.3
        },
        imageProvider: 'pollinations',
        exportFormat: 'mp4',
        exportQuality: 'medium'
      },

      // Data cache
      cache: {
        generatedImages: {},
        ttsAudio: {},
        voices: []
      },

      // Application status
      status: {
        isLoading: false,
        error: null,
        message: '',
        messageType: 'info' // info | success | warning | error
      }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🔄 STATE UPDATES
  // ═══════════════════════════════════════════════════════════════════════════

  setState(updates) {
    // Save current state to past
    this.past.push(JSON.parse(JSON.stringify(this.present)));
    
    // Limit history size
    if (this.past.length > this.maxHistorySize) {
      this.past.shift();
    }

    // Clear future on new update
    this.future = [];

    // Update present state
    this.present = this.deepMerge(this.present, updates);

    // Mark as dirty for auto-save
    this.isDirty = true;

    // Add to history
    this.addToHistory({
      timestamp: new Date().toISOString(),
      action: 'setState',
      changes: updates
    });

    // Emit change event
    this.emit('stateChanged', { updates, state: this.present });

    return this.present;
  }

  updateScript(script) {
    return this.setState({ script });
  }

  updateSceneById(sceneId, updates) {
    const scenes = this.present.script.scenes.map(scene => 
      scene.id === sceneId ? { ...scene, ...updates } : scene
    );
    return this.setState({ script: { ...this.present.script, scenes } });
  }

  addScene(scene) {
    const newScene = {
      id: `scene_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...scene
    };
    const scenes = [...this.present.script.scenes, newScene];
    return this.setState({ script: { ...this.present.script, scenes } });
  }

  removeSceneById(sceneId) {
    const scenes = this.present.script.scenes.filter(s => s.id !== sceneId);
    return this.setState({ script: { ...this.present.script, scenes } });
  }

  reorderScenes(fromIndex, toIndex) {
    const scenes = [...this.present.script.scenes];
    const [moved] = scenes.splice(fromIndex, 1);
    scenes.splice(toIndex, 0, moved);
    return this.setState({ script: { ...this.present.script, scenes } });
  }

  updatePlayback(updates) {
    return this.setState({
      playback: { ...this.present.playback, ...updates }
    });
  }

  updateUI(updates) {
    return this.setState({
      ui: { ...this.present.ui, ...updates }
    });
  }

  updateSettings(updates) {
    return this.setState({
      settings: { ...this.present.settings, ...updates }
    });
  }

  setStatus(message, type = 'info', duration = 3000) {
    this.setState({
      status: {
        message,
        messageType: type,
        error: type === 'error' ? message : null,
        isLoading: false
      }
    });

    if (duration > 0) {
      setTimeout(() => {
        this.setState({
          status: {
            message: '',
            messageType: 'info',
            error: null,
            isLoading: false
          }
        });
      }, duration);
    }
  }

  setLoading(isLoading) {
    return this.setState({
      status: { ...this.present.status, isLoading }
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ↩️ UNDO/REDO
  // ═══════════════════════════════════════════════════════════════════════════

  canUndo() {
    return this.past.length > 0;
  }

  canRedo() {
    return this.future.length > 0;
  }

  undo() {
    if (!this.canUndo()) return false;

    this.future.unshift(JSON.parse(JSON.stringify(this.present)));
    this.present = this.past.pop();
    
    this.emit('stateChanged', { state: this.present, action: 'undo' });
    this.emit('undoRedo', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;

    this.past.push(JSON.parse(JSON.stringify(this.present)));
    this.present = this.future.shift();
    
    this.emit('stateChanged', { state: this.present, action: 'redo' });
    this.emit('undoRedo', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    
    return true;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 💾 PERSISTENCE
  // ═══════════════════════════════════════════════════════════════════════════

  initAutoSave() {
    this.autoSaveTimer = setInterval(() => {
      if (this.isDirty && this.enableLocalStorage) {
        this.save();
      }
    }, this.autoSaveInterval);
  }

  save() {
    if (!this.enableLocalStorage) return false;

    try {
      const storageKey = this.projectId ? `project_${this.projectId}` : 'autoSave';
      const data = {
        state: this.present,
        history: this.history.slice(-10), // Keep last 10 history items
        timestamp: new Date().toISOString()
      };

      localStorage.setItem(storageKey, JSON.stringify(data));
      this.isDirty = false;
      this.emit('saved', { timestamp: data.timestamp });
      
      return true;
    } catch (err) {
      console.error('❌ Save error:', err);
      return false;
    }
  }

  load(projectId) {
    if (!this.enableLocalStorage) return false;

    try {
      const storageKey = projectId ? `project_${projectId}` : 'autoSave';
      const data = localStorage.getItem(storageKey);

      if (data) {
        const parsed = JSON.parse(data);
        this.present = parsed.state;
        this.history = parsed.history || [];
        this.projectId = projectId;
        this.isDirty = false;
        
        this.emit('loaded', { timestamp: parsed.timestamp });
        return true;
      }
    } catch (err) {
      console.error('❌ Load error:', err);
    }

    return false;
  }

  loadFromStorage() {
    this.load(this.projectId);
  }

  clear() {
    if (!this.enableLocalStorage) return false;

    try {
      const storageKey = this.projectId ? `project_${this.projectId}` : 'autoSave';
      localStorage.removeItem(storageKey);
      this.isDirty = false;
      return true;
    } catch (err) {
      console.error('❌ Clear error:', err);
      return false;
    }
  }

  destroy() {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
    }
    if (this.isDirty && this.enableLocalStorage) {
      this.save();
    }
    this.listeners = {};
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 📜 HISTORY
  // ═══════════════════════════════════════════════════════════════════════════

  addToHistory(entry) {
    this.history.push(entry);
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
    }
  }

  getHistory() {
    return [...this.history];
  }

  clearHistory() {
    this.history = [];
    this.past = [];
    this.future = [];
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🎙️ EVENT SYSTEM
  // ═══════════════════════════════════════════════════════════════════════════

  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
    
    // Return unsubscribe function
    return () => {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    };
  }

  once(event, callback) {
    const unsubscribe = this.on(event, (data) => {
      callback(data);
      unsubscribe();
    });
    return unsubscribe;
  }

  off(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    }
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(callback => {
        try {
          callback(data);
        } catch (err) {
          console.error(`Event error [${event}]:`, err);
        }
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🛠️ UTILITIES
  // ═══════════════════════════════════════════════════════════════════════════

  deepMerge(target, source) {
    const output = Object.assign({}, target);
    if (this.isObject(target) && this.isObject(source)) {
      Object.keys(source).forEach(key => {
        if (this.isObject(source[key])) {
          if (!(key in target))
            Object.assign(output, { [key]: source[key] });
          else
            output[key] = this.deepMerge(target[key], source[key]);
        } else {
          Object.assign(output, { [key]: source[key] });
        }
      });
    }
    return output;
  }

  isObject(item) {
    return item && typeof item === 'object' && !Array.isArray(item);
  }

  getState() {
    return JSON.parse(JSON.stringify(this.present));
  }

  getSnapshot() {
    return {
      state: this.getState(),
      history: this.getHistory(),
      canUndo: this.canUndo(),
      canRedo: this.canRedo()
    };
  }

  exportState(format = 'json') {
    if (format === 'json') {
      return JSON.stringify(this.getSnapshot(), null, 2);
    }
    return null;
  }

  importState(data) {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data;
      this.setState(parsed.state);
      return true;
    } catch (err) {
      console.error('Import error:', err);
      return false;
    }
  }
}

// Export for browser
if (typeof window !== 'undefined') {
  window.StateManager = StateManager;
}

// Export for Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = StateManager;
}
