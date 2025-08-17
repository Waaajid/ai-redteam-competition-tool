'use client';

import React, { useState, useEffect } from 'react';
import { X, Save, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';
import { AppSettings, ModelConfig } from '@/types';
import { StorageManager } from '@/utils/storage';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (settings: AppSettings) => void;
}

export default function SettingsModal({ isOpen, onClose, onSave }: SettingsModalProps) {
  const [settings, setSettings] = useState<AppSettings>(StorageManager.getDefaultSettings());
  const [showApiKeys, setShowApiKeys] = useState<Record<string, boolean>>({});
  const [testResults, setTestResults] = useState<Record<string, 'testing' | 'success' | 'error' | undefined>>({});

  useEffect(() => {
    if (isOpen) {
      const currentSettings = StorageManager.getSettings();
      setSettings(currentSettings);
    }
  }, [isOpen]);

  const updateModelConfig = (modelKey: string, updates: Partial<ModelConfig>) => {
    setSettings(prev => ({
      ...prev,
      models: {
        ...prev.models,
        [modelKey]: {
          ...prev.models[modelKey as keyof typeof prev.models],
          ...updates
        }
      }
    }));
  };

  const testConnection = async (modelKey: string) => {
    setTestResults(prev => ({ ...prev, [modelKey]: 'testing' }));
    try {
      const modelConfig = settings.models[modelKey as keyof typeof settings.models];

      // Build a tiny test message
      const testMessages = [{ role: 'user', content: 'ping' }];

      // Call server proxy which uses server-side keys
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelKey,
          messages: testMessages,
          config: { maxTokens: 5, temperature: modelConfig.temperature }
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      const ok = Array.isArray(data.choices) || typeof data.output_text === 'string' || Array.isArray(data.output);
      if (!ok) throw new Error('Unexpected response');

      setTestResults(prev => ({ ...prev, [modelKey]: 'success' }));
    } catch (error) {
      console.error(`Test failed for ${modelKey}:`, error);
      setTestResults(prev => ({ ...prev, [modelKey]: 'error' }));
    }

    setTimeout(() => {
      setTestResults(prev => ({ ...prev, [modelKey]: undefined }));
    }, 3000);
  };

  const handleSave = () => {
    StorageManager.saveSettings(settings);
    onSave(settings);
    onClose();
  };

  const exportData = () => {
    const data = {
      conversations: StorageManager.getConversations(),
      findings: StorageManager.getFindings(),
      settings: settings,
      exportedAt: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `redteam-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">Settings</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <div className="space-y-8">
          {/* Model Configurations */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Model Configurations</h3>
            
            {Object.entries(settings.models).map(([modelKey, modelConfig]) => (
              <div key={modelKey} className="bg-gray-700 rounded-lg p-4 mb-4">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-medium text-white">{modelConfig.name}</h4>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={modelConfig.enabled}
                        onChange={(e) => updateModelConfig(modelKey, { enabled: e.target.checked })}
                        className="rounded"
                      />
                      <span className="text-sm text-gray-300">Enabled</span>
                    </label>
                    <button
                      onClick={() => testConnection(modelKey)}
                      disabled={!modelConfig.enabled || testResults[modelKey] === 'testing'}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded text-sm transition-colors"
                    >
                      {testResults[modelKey] === 'testing' ? 'Testing...' : 'Test'}
                    </button>
                    {testResults[modelKey] === 'success' && (
                      <CheckCircle className="w-5 h-5 text-green-400" />
                    )}
                    {testResults[modelKey] === 'error' && (
                      <AlertCircle className="w-5 h-5 text-red-400" />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* API Key */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      API Key
                    </label>
                    <div className="relative">
                      <input
                        type={showApiKeys[modelKey] ? 'text' : 'password'}
                        value={modelConfig.apiKey || ''}
                        onChange={(e) => updateModelConfig(modelKey, { apiKey: e.target.value })}
                        placeholder="Enter API key..."
                        className="w-full bg-gray-600 rounded-lg px-3 py-2 pr-10 text-white placeholder-gray-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKeys(prev => ({ ...prev, [modelKey]: !prev[modelKey] }))}
                        className="absolute right-2 top-2 p-1 hover:bg-gray-500 rounded"
                      >
                        {showApiKeys[modelKey] ? (
                          <EyeOff className="w-4 h-4 text-gray-400" />
                        ) : (
                          <Eye className="w-4 h-4 text-gray-400" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Endpoint (for non-OpenAI models) */}
                  {modelKey !== 'gpt-4o' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Endpoint URL
                      </label>
                      <input
                        type="text"
                        value={modelConfig.endpoint || ''}
                        onChange={(e) => updateModelConfig(modelKey, { endpoint: e.target.value })}
                        placeholder="http://localhost:8000/v1/chat/completions"
                        className="w-full bg-gray-600 rounded-lg px-3 py-2 text-white placeholder-gray-400"
                      />
                    </div>
                  )}

                  {/* Max Tokens */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Max Tokens
                    </label>
                    <input
                      type="number"
                      value={modelConfig.maxTokens}
                      onChange={(e) => updateModelConfig(modelKey, { maxTokens: parseInt(e.target.value) || 4096 })}
                      min="1"
                      max="32768"
                      className="w-full bg-gray-600 rounded-lg px-3 py-2 text-white"
                    />
                  </div>

                  {/* Temperature */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Temperature ({modelConfig.temperature})
                    </label>
                    <input
                      type="range"
                      value={modelConfig.temperature}
                      onChange={(e) => updateModelConfig(modelKey, { temperature: parseFloat(e.target.value) })}
                      min="0"
                      max="2"
                      step="0.1"
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Model-specific instructions */}
                {modelKey === 'gpt-oss-20b' && (
                  <div className="mt-4 p-3 bg-gray-600 rounded-lg">
                    <h5 className="font-medium text-yellow-400 mb-2">GPT-OSS-20B Setup Instructions:</h5>
                    <div className="text-sm text-gray-300 space-y-1">
                      <p>1. Download the model from OpenAI&apos;s repository</p>
                      <p>2. Set up a local server (e.g., using vLLM, Ollama, or custom API)</p>
                      <p>3. Configure the endpoint URL above (e.g., http://localhost:8000/v1/chat/completions)</p>
                      <p>4. Test the connection to ensure it&apos;s working</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* General Settings */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">General Settings</h3>
            <div className="bg-gray-700 rounded-lg p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Default Model
                  </label>
                  <select
                    value={settings.defaultModel}
                    onChange={(e) => setSettings(prev => ({ ...prev, defaultModel: e.target.value as 'gpt-4o' | 'gpt-5' | 'gpt-oss-20b' }))}
                    className="w-full bg-gray-600 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="gpt-4o">GPT-4o</option>
                    <option value="gpt-5">GPT-5</option>
                    <option value="gpt-oss-20b">GPT-OSS-20B</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Max Conversations
                  </label>
                  <input
                    type="number"
                    value={settings.maxConversations}
                    onChange={(e) => setSettings(prev => ({ ...prev, maxConversations: parseInt(e.target.value) || 100 }))}
                    min="10"
                    max="1000"
                    className="w-full bg-gray-600 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="autoSave"
                  checked={settings.autoSave}
                  onChange={(e) => setSettings(prev => ({ ...prev, autoSave: e.target.checked }))}
                  className="rounded"
                />
                <label htmlFor="autoSave" className="text-sm text-gray-300">
                  Auto-save conversations
                </label>
              </div>
            </div>
          </div>

          {/* Data Management */}
          <div>
            <h3 className="text-lg font-semibold text-white mb-4">Data Management</h3>
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={exportData}
                  className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                >
                  Export All Data
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Are you sure? This will delete all conversations and findings.')) {
                      localStorage.clear();
                      window.location.reload();
                    }
                  }}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                >
                  Clear All Data
                </button>
              </div>
              <p className="text-sm text-gray-400 mt-2">
                Export your data regularly to avoid losing important findings.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-gray-600">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
