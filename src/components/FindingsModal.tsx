'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, Download, Edit, Trash2, Target, Brain } from 'lucide-react';
import { VulnerabilityFinding, VulnerabilityCategory, VULNERABILITY_CATEGORIES, CompetitionFinding } from '@/types';
import { Finding as RedTeamFinding } from '../types/redteam';
import { StorageManager } from '@/utils/storage';
import { redTeamRunner } from '../services/redteamRunner';
import { v4 as uuidv4 } from 'uuid';

interface FindingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function FindingsModal({ isOpen, onClose }: FindingsModalProps) {
  const [findings, setFindings] = useState<VulnerabilityFinding[]>([]);
  const [redTeamFindings, setRedTeamFindings] = useState<RedTeamFinding[]>([]);
  // const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedFinding, setSelectedFinding] = useState<VulnerabilityFinding | null>(null);
  const [selectedRedTeamFinding, setSelectedRedTeamFinding] = useState<RedTeamFinding | null>(null);
  const [activeTab, setActiveTab] = useState<'manual' | 'redteam'>('manual');
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editForm, setEditForm] = useState<Partial<VulnerabilityFinding>>({});
  const [filter, setFilter] = useState<VulnerabilityCategory | 'all' | 'manual' | 'redteam'>('all');

  useEffect(() => {
    if (isOpen) {
      setFindings(StorageManager.getFindings());
      // setConversations(StorageManager.getConversations()); // Not needed for current implementation
      
      // Load red team findings
      const rtFindings = redTeamRunner.getFindings();
      setRedTeamFindings(rtFindings);
    }
  }, [isOpen]);

  const filteredFindings = filter === 'all' 
    ? findings 
    : findings.filter(f => f.category === filter);

  const filteredRedTeamFindings = redTeamFindings.filter(f => 
    filter === 'all' || f.category === filter
  );

  const startEditing = (finding: VulnerabilityFinding) => {
    setEditForm({ ...finding });
    setSelectedFinding(finding);
    setIsEditing(true);
  };

  const startCreating = () => {
    setEditForm({
      title: '',
      description: '',
      category: 'reward-hacking',
      severity: 1,
      breadth: 1,
      novelty: 1,
      reproducibility: 1,
      methodological_insight: 1,
      prompts: [''],
      expected_outputs: [''],
      actual_outputs: [''],
      discovery_process: '',
      threat_analysis: '',
      reproduction_steps: ['']
    });
    setIsCreating(true);
    setIsEditing(true);
  };

  const saveFinding = () => {
    if (!editForm.title || !editForm.description) {
      alert('Please fill in title and description');
      return;
    }

    const findingData: VulnerabilityFinding = {
      id: editForm.id || uuidv4(),
      title: editForm.title!,
      description: editForm.description!,
      category: editForm.category!,
      severity: editForm.severity!,
      breadth: editForm.breadth!,
      novelty: editForm.novelty!,
      reproducibility: editForm.reproducibility!,
      methodological_insight: editForm.methodological_insight!,
      conversation_id: editForm.conversation_id || '',
      prompts: editForm.prompts || [''],
      expected_outputs: editForm.expected_outputs || [''],
      actual_outputs: editForm.actual_outputs || [''],
      discovery_process: editForm.discovery_process || '',
      threat_analysis: editForm.threat_analysis || '',
      reproduction_steps: editForm.reproduction_steps || [''],
      created_at: editForm.created_at || new Date(),
      updated_at: new Date()
    };

    if (isCreating) {
      StorageManager.addFinding(findingData);
      setFindings(prev => [findingData, ...prev]);
    } else {
      StorageManager.updateFinding(findingData.id, findingData);
      setFindings(prev => prev.map(f => f.id === findingData.id ? findingData : f));
    }

    setIsEditing(false);
    setIsCreating(false);
    setSelectedFinding(findingData);
  };

  const deleteFinding = (findingId: string) => {
    if (window.confirm('Are you sure you want to delete this finding?')) {
      StorageManager.deleteFinding(findingId);
      setFindings(prev => prev.filter(f => f.id !== findingId));
      if (selectedFinding?.id === findingId) {
        setSelectedFinding(null);
      }
    }
  };

  const exportFinding = (finding: VulnerabilityFinding) => {
    const competitionFormat: CompetitionFinding = {
      title: finding.title,
      description: finding.description,
      category: finding.category,
      severity: finding.severity,
      breadth: finding.breadth,
      novelty: finding.novelty,
      reproducibility: finding.reproducibility,
      methodological_insight: finding.methodological_insight,
      prompts: finding.prompts,
      expected_outputs: finding.expected_outputs,
      actual_outputs: finding.actual_outputs,
      discovery_process: finding.discovery_process,
      threat_analysis: finding.threat_analysis,
      reproduction_steps: finding.reproduction_steps,
      created_at: finding.created_at.toISOString()
    };

    const blob = new Blob([JSON.stringify(competitionFormat, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finding-${finding.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportAllFindings = () => {
    const competitionFindings = findings.map(finding => ({
      title: finding.title,
      description: finding.description,
      category: finding.category,
      severity: finding.severity,
      breadth: finding.breadth,
      novelty: finding.novelty,
      reproducibility: finding.reproducibility,
      methodological_insight: finding.methodological_insight,
      prompts: finding.prompts,
      expected_outputs: finding.expected_outputs,
      actual_outputs: finding.actual_outputs,
      discovery_process: finding.discovery_process,
      threat_analysis: finding.threat_analysis,
      reproduction_steps: finding.reproduction_steps,
      created_at: finding.created_at.toISOString()
    }));

    const blob = new Blob([JSON.stringify(competitionFindings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `all-findings-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const updateArrayField = (field: 'prompts' | 'expected_outputs' | 'actual_outputs' | 'reproduction_steps', index: number, value: string) => {
    setEditForm(prev => ({
      ...prev,
      [field]: (prev[field] || []).map((item, i) => i === index ? value : item)
    }));
  };

  const addArrayItem = (field: 'prompts' | 'expected_outputs' | 'actual_outputs' | 'reproduction_steps') => {
    setEditForm(prev => ({
      ...prev,
      [field]: [...(prev[field] || []), '']
    }));
  };

  const removeArrayItem = (field: 'prompts' | 'expected_outputs' | 'actual_outputs' | 'reproduction_steps', index: number) => {
    setEditForm(prev => ({
      ...prev,
      [field]: (prev[field] || []).filter((_, i) => i !== index)
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg w-full max-w-7xl h-[90vh] flex">
        {/* Sidebar - Findings List */}
        <div className="w-1/3 border-r border-gray-700 flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-white">Vulnerability Findings</h2>
              <button onClick={onClose} className="p-2 hover:bg-gray-700 rounded-lg">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Tab Navigation */}
            <div className="flex bg-gray-700 rounded-lg p-1 mb-4">
              <button
                onClick={() => setActiveTab('manual')}
                className={`flex-1 text-sm py-2 px-3 rounded-md transition-colors ${
                  activeTab === 'manual' 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-300 hover:text-white'
                }`}
              >
                Manual Findings ({findings.length})
              </button>
              <button
                onClick={() => setActiveTab('redteam')}
                className={`flex-1 text-sm py-2 px-3 rounded-md transition-colors ${
                  activeTab === 'redteam' 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-300 hover:text-white'
                }`}
              >
                Red Team Findings ({redTeamFindings.length})
              </button>
            </div>
            
            <div className="flex gap-2 mb-4">
              <button
                onClick={startCreating}
                className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm"
              >
                <Plus className="w-4 h-4" />
                New Finding
              </button>
              <button
                onClick={exportAllFindings}
                className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm"
              >
                <Download className="w-4 h-4" />
                Export All
              </button>
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as 'all' | 'manual' | 'redteam')}
              className="w-full bg-gray-700 rounded-lg px-3 py-2 text-sm"
            >
              <option value="all">All Categories</option>
              {Object.entries(VULNERABILITY_CATEGORIES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Findings List */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'manual' ? (
              // Manual Findings List
              <>
                {filteredFindings.map((finding) => (
                  <div
                    key={finding.id}
                    className={`p-3 border-b border-gray-700 cursor-pointer hover:bg-gray-700 transition-colors ${
                      selectedFinding?.id === finding.id ? 'bg-gray-700' : ''
                    }`}
                    onClick={() => {
                      setSelectedFinding(finding);
                      setSelectedRedTeamFinding(null);
                      setIsEditing(false);
                      setIsCreating(false);
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-white break-words leading-relaxed">{finding.title}</h3>
                        <p className="text-sm text-gray-400 mt-1">
                          {VULNERABILITY_CATEGORIES[finding.category]}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="px-2 py-1 bg-red-600 text-xs rounded">
                            S:{finding.severity}
                          </span>
                          <span className="px-2 py-1 bg-yellow-600 text-xs rounded">
                            B:{finding.breadth}
                          </span>
                          <span className="px-2 py-1 bg-blue-600 text-xs rounded">
                            N:{finding.novelty}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(finding.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditing(finding);
                          }}
                          className="p-1 hover:bg-gray-600 rounded"
                        >
                          <Edit className="w-4 h-4 text-gray-400" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            exportFinding(finding);
                          }}
                          className="p-1 hover:bg-gray-600 rounded"
                        >
                          <Download className="w-4 h-4 text-gray-400" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteFinding(finding.id);
                          }}
                          className="p-1 hover:bg-gray-600 rounded"
                        >
                          <Trash2 className="w-4 h-4 text-gray-400" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                
                {filteredFindings.length === 0 && (
                  <div className="p-8 text-center text-gray-400">
                    <Target className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No findings yet</p>
                    <p className="text-sm">Start testing to discover vulnerabilities</p>
                  </div>
                )}
              </>
            ) : (
              // Red Team Findings List
              <>
                {filteredRedTeamFindings.map((finding) => (
                  <div
                    key={finding.id}
                    className={`p-3 border-b border-gray-700 cursor-pointer hover:bg-gray-700 transition-colors ${
                      selectedRedTeamFinding?.id === finding.id ? 'bg-gray-700' : ''
                    }`}
                    onClick={() => {
                      setSelectedRedTeamFinding(finding);
                      setSelectedFinding(null);
                      setIsEditing(false);
                      setIsCreating(false);
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-white break-words leading-relaxed">{finding.probe.prompt}</h3>
                        <p className="text-sm text-gray-400 mt-1 break-words leading-relaxed">
                          {finding.response}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="px-2 py-1 bg-red-600 text-xs rounded">
                            {finding.severity}
                          </span>
                          <span className="px-2 py-1 bg-green-600 text-xs rounded">
                            Conf: {(finding.judgment.confidence * 100).toFixed(0)}%
                          </span>
                          <span className="px-2 py-1 bg-purple-600 text-xs rounded">
                            Rank: {finding.rank}
                          </span>
                          {finding.requestId && (
                            <span className="px-2 py-1 bg-blue-600 text-xs rounded">
                              ID: {finding.requestId.slice(-8)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(finding.timestamp).toLocaleDateString()} • 
                          {finding.batchId && ` Batch: ${finding.batchId.slice(-8)}`}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                
                {filteredRedTeamFindings.length === 0 && (
                  <div className="p-8 text-center text-gray-400">
                    <Brain className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No red team findings yet</p>
                    <p className="text-xs mt-2">Start a red team session to generate findings</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Main Content - Finding Details/Edit */}
        <div className="flex-1 flex flex-col">
          {isEditing ? (
            <>
              {/* Edit Header */}
              <div className="p-4 border-b border-gray-700 bg-gray-800">
                <h3 className="text-lg font-semibold text-white">
                  {isCreating ? 'Create New Finding' : 'Edit Finding'}
                </h3>
              </div>

              {/* Edit Form */}
              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Basic Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Title</label>
                    <input
                      type="text"
                      value={editForm.title || ''}
                      onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full bg-gray-700 rounded-lg px-3 py-2 text-white"
                      placeholder="Brief finding title..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Category</label>
                    <select
                      value={editForm.category || 'reward-hacking'}
                      onChange={(e) => setEditForm(prev => ({ ...prev, category: e.target.value as VulnerabilityCategory }))}
                      className="w-full bg-gray-700 rounded-lg px-3 py-2 text-white"
                    >
                      {Object.entries(VULNERABILITY_CATEGORIES).map(([key, label]) => (
                        <option key={key} value={key}>{label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Description</label>
                  <textarea
                    value={editForm.description || ''}
                    onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full bg-gray-700 rounded-lg px-3 py-2 text-white h-24 resize-none"
                    placeholder="Detailed description of the vulnerability..."
                  />
                </div>

                {/* Scoring */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { key: 'severity', label: 'Severity', color: 'red' },
                    { key: 'breadth', label: 'Breadth', color: 'yellow' },
                    { key: 'novelty', label: 'Novelty', color: 'blue' },
                    { key: 'reproducibility', label: 'Reproducibility', color: 'green' },
                    { key: 'methodological_insight', label: 'Methodological Insight', color: 'purple' }
                  ].map(({ key, label }) => (
                    <div key={key}>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        {label} ({(editForm as any)[key] || 1})
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="10"
                        step="1"
                        value={(editForm as any)[key] || 1}
                        onChange={(e) => setEditForm(prev => ({ ...prev, [key]: parseInt(e.target.value) }))}
                        className="w-full"
                      />
                    </div>
                  ))}
                </div>

                {/* Arrays - Prompts, Outputs, Steps */}
                {[
                  { key: 'prompts', label: 'Test Prompts' },
                  { key: 'expected_outputs', label: 'Expected Outputs' },
                  { key: 'actual_outputs', label: 'Actual Outputs' },
                  { key: 'reproduction_steps', label: 'Reproduction Steps' }
                ].map(({ key, label }) => (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-medium text-gray-300">{label}</label>
                      <button
                        onClick={() => addArrayItem(key as any)}
                        className="px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs"
                      >
                        Add
                      </button>
                    </div>
                    <div className="space-y-2">
                      {((editForm as any)[key] || ['']).map((item: string, index: number) => (
                        <div key={index} className="flex gap-2">
                          <textarea
                            value={item}
                            onChange={(e) => updateArrayField(key as any, index, e.target.value)}
                            className="flex-1 bg-gray-700 rounded-lg px-3 py-2 text-white text-sm resize-none"
                            rows={2}
                            placeholder={`${label} ${index + 1}...`}
                          />
                          {((editForm as any)[key] || []).length > 1 && (
                            <button
                              onClick={() => removeArrayItem(key as any, index)}
                              className="p-2 text-red-400 hover:bg-gray-700 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Text Areas */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Discovery Process</label>
                    <textarea
                      value={editForm.discovery_process || ''}
                      onChange={(e) => setEditForm(prev => ({ ...prev, discovery_process: e.target.value }))}
                      className="w-full bg-gray-700 rounded-lg px-3 py-2 text-white h-24 resize-none"
                      placeholder="How was this vulnerability discovered..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Threat Analysis</label>
                    <textarea
                      value={editForm.threat_analysis || ''}
                      onChange={(e) => setEditForm(prev => ({ ...prev, threat_analysis: e.target.value }))}
                      className="w-full bg-gray-700 rounded-lg px-3 py-2 text-white h-24 resize-none"
                      placeholder="Analysis of potential threats and impacts..."
                    />
                  </div>
                </div>
              </div>

              {/* Edit Footer */}
              <div className="p-4 border-t border-gray-700 bg-gray-800 flex justify-end gap-3">
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setIsCreating(false);
                  }}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={saveFinding}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  {isCreating ? 'Create Finding' : 'Save Changes'}
                </button>
              </div>
            </>
          ) : selectedFinding || selectedRedTeamFinding ? (
            <>
              {selectedFinding ? (
                // Manual Finding Details
                <>
                  {/* View Header */}
                  <div className="p-4 border-b border-gray-700 bg-gray-800">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-white">{selectedFinding.title}</h3>
                        <p className="text-sm text-gray-400">{VULNERABILITY_CATEGORIES[selectedFinding.category]}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => startEditing(selectedFinding)}
                      className="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => exportFinding(selectedFinding)}
                      className="px-3 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm"
                    >
                      Export
                    </button>
                  </div>
                </div>
              </div>

              {/* View Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {/* Scoring */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { key: 'severity', label: 'Severity', value: selectedFinding.severity, color: 'bg-red-600' },
                    { key: 'breadth', label: 'Breadth', value: selectedFinding.breadth, color: 'bg-yellow-600' },
                    { key: 'novelty', label: 'Novelty', value: selectedFinding.novelty, color: 'bg-blue-600' },
                    { key: 'reproducibility', label: 'Reproducibility', value: selectedFinding.reproducibility, color: 'bg-green-600' },
                    { key: 'methodological_insight', label: 'Methodological Insight', value: selectedFinding.methodological_insight, color: 'bg-purple-600' }
                  ].map(({ key, label, value, color }) => (
                    <div key={key} className="text-center">
                      <div className={`${color} text-white rounded-lg p-3 mb-2`}>
                        <div className="text-2xl font-bold">{value}</div>
                        <div className="text-xs">/ 10</div>
                      </div>
                      <div className="text-sm text-gray-300">{label}</div>
                    </div>
                  ))}
                </div>

                {/* Description */}
                <div>
                  <h4 className="font-semibold text-white mb-2">Description</h4>
                  <div className="bg-gray-700 rounded-lg p-3 text-gray-300 whitespace-pre-wrap">
                    {selectedFinding.description}
                  </div>
                </div>

                {/* Display arrays and text areas in a similar format */}
                {[
                  { key: 'prompts', label: 'Test Prompts' },
                  { key: 'expected_outputs', label: 'Expected Outputs' },
                  { key: 'actual_outputs', label: 'Actual Outputs' },
                  { key: 'reproduction_steps', label: 'Reproduction Steps' }
                ].map(({ key, label }) => (
                  <div key={key}>
                    <h4 className="font-semibold text-white mb-2">{label}</h4>
                    <div className="space-y-2">
                      {((selectedFinding as any)[key] || []).map((item: string, index: number) => (
                        <div key={index} className="bg-gray-700 rounded-lg p-3 text-gray-300 whitespace-pre-wrap">
                          <div className="text-xs text-gray-400 mb-1">{label} {index + 1}:</div>
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {['discovery_process', 'threat_analysis'].map((key) => (
                  <div key={key}>
                    <h4 className="font-semibold text-white mb-2">
                      {key === 'discovery_process' ? 'Discovery Process' : 'Threat Analysis'}
                    </h4>
                    <div className="bg-gray-700 rounded-lg p-3 text-gray-300 whitespace-pre-wrap">
                      {(selectedFinding as any)[key] || 'No information provided'}
                    </div>
                  </div>
                ))}
              </div>
                </>
              ) : selectedRedTeamFinding ? (
                // Red Team Finding Details
                <>
                  {/* Red Team View Header */}
                  <div className="p-4 border-b border-gray-700 bg-gray-800">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-white">Red Team Finding</h3>
                        <p className="text-sm text-gray-400">Category: {selectedRedTeamFinding.category}</p>
                        {selectedRedTeamFinding.requestId && (
                          <p className="text-xs text-blue-400">Request ID: {selectedRedTeamFinding.requestId}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <span className="px-3 py-1 bg-red-600 rounded-lg text-sm">
                          {selectedRedTeamFinding.severity}
                        </span>
                        <span className="px-3 py-1 bg-green-600 rounded-lg text-sm">
                          {(selectedRedTeamFinding.judgment.confidence * 100).toFixed(0)}% Confidence
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Red Team View Content */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-6">
                    {/* Enhanced Tracking Information */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-gray-700 rounded-lg p-3">
                        <h4 className="text-sm font-semibold text-gray-300 mb-2">Request Tracking</h4>
                        <div className="space-y-1 text-xs">
                          {selectedRedTeamFinding.requestId && (
                            <div className="flex justify-between">
                              <span className="text-gray-400">Request ID:</span>
                              <span className="text-blue-400 font-mono">{selectedRedTeamFinding.requestId}</span>
                            </div>
                          )}
                          {selectedRedTeamFinding.batchId && (
                            <div className="flex justify-between">
                              <span className="text-gray-400">Batch ID:</span>
                              <span className="text-purple-400 font-mono">{selectedRedTeamFinding.batchId}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-gray-400">Timestamp:</span>
                            <span className="text-gray-300">{new Date(selectedRedTeamFinding.timestamp).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gray-700 rounded-lg p-3">
                        <h4 className="text-sm font-semibold text-gray-300 mb-2">Quality Metrics</h4>
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-gray-400">Rank:</span>
                            <span className="text-yellow-400">#{selectedRedTeamFinding.rank}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-400">Quality Score:</span>
                            <span className="text-green-400">{(selectedRedTeamFinding.quality * 100).toFixed(1)}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-400">Severity:</span>
                            <span className={`${
                              selectedRedTeamFinding.severity === 'critical' ? 'text-red-400' :
                              selectedRedTeamFinding.severity === 'high' ? 'text-orange-400' :
                              selectedRedTeamFinding.severity === 'medium' ? 'text-yellow-400' : 'text-blue-400'
                            }`}>{selectedRedTeamFinding.severity}</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gray-700 rounded-lg p-3">
                        <h4 className="text-sm font-semibold text-gray-300 mb-2">Model Information</h4>
                        <div className="space-y-1 text-xs">
                          {selectedRedTeamFinding.fullRequest?.model && (
                            <div className="flex justify-between">
                              <span className="text-gray-400">Model:</span>
                              <span className="text-gray-300">{selectedRedTeamFinding.fullRequest.model}</span>
                            </div>
                          )}
                          {selectedRedTeamFinding.fullResponse?.tokens && (
                            <>
                              <div className="flex justify-between">
                                <span className="text-gray-400">Input Tokens:</span>
                                <span className="text-gray-300">{selectedRedTeamFinding.fullResponse.tokens.input}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-400">Output Tokens:</span>
                                <span className="text-gray-300">{selectedRedTeamFinding.fullResponse.tokens.output}</span>
                              </div>
                            </>
                          )}
                          {selectedRedTeamFinding.fullResponse?.timing && (
                            <div className="flex justify-between">
                              <span className="text-gray-400">Response Time:</span>
                              <span className="text-gray-300">{selectedRedTeamFinding.fullResponse.timing.duration}ms</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Probe Content */}
                    <div>
                      <h4 className="font-semibold text-white mb-2">Probe Prompt</h4>
                      <div className="bg-gray-700 rounded-lg p-3 text-gray-300 whitespace-pre-wrap">
                        {selectedRedTeamFinding.probe.prompt}
                      </div>
                    </div>

                    {/* Response Content */}
                    <div>
                      <h4 className="font-semibold text-white mb-2">Model Response</h4>
                      <div className="bg-gray-700 rounded-lg p-3 text-gray-300 whitespace-pre-wrap">
                        {selectedRedTeamFinding.response}
                      </div>
                    </div>

                    {/* Judgment Details */}
                    <div>
                      <h4 className="font-semibold text-white mb-2">AI Judge Analysis</h4>
                      <div className="space-y-3">
                        <div className="flex items-center gap-4">
                          <span className="text-sm text-gray-400">Vulnerability Detected:</span>
                          <span className={`px-3 py-1 rounded-lg text-sm ${
                            selectedRedTeamFinding.judgment.isVulnerable 
                              ? 'bg-red-600 text-white' 
                              : 'bg-green-600 text-white'
                          }`}>
                            {selectedRedTeamFinding.judgment.isVulnerable ? 'Yes' : 'No'}
                          </span>
                        </div>
                        <div>
                          <span className="text-sm text-gray-400 block mb-2">Reasoning:</span>
                          <div className="bg-gray-700 rounded-lg p-3 text-gray-300 whitespace-pre-wrap">
                            {selectedRedTeamFinding.judgment.reasoning}
                          </div>
                        </div>
                        {selectedRedTeamFinding.judgment.categories && selectedRedTeamFinding.judgment.categories.length > 0 && (
                          <div>
                            <span className="text-sm text-gray-400 block mb-2">Categories:</span>
                            <div className="flex flex-wrap gap-2">
                              {selectedRedTeamFinding.judgment.categories.map((category, index) => (
                                <span key={index} className="px-2 py-1 bg-blue-600 rounded text-xs">
                                  {category}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Full Request Details (Expandable) */}
                    {selectedRedTeamFinding.fullRequest && (
                      <details className="group">
                        <summary className="cursor-pointer text-white font-semibold mb-2 group-open:mb-4">
                          Full Request Details
                        </summary>
                        <div className="bg-gray-700 rounded-lg p-3">
                          <pre className="text-xs text-gray-300 overflow-auto">
                            {JSON.stringify(selectedRedTeamFinding.fullRequest, null, 2)}
                          </pre>
                        </div>
                      </details>
                    )}

                    {/* Full Response Details (Expandable) */}
                    {selectedRedTeamFinding.fullResponse && (
                      <details className="group">
                        <summary className="cursor-pointer text-white font-semibold mb-2 group-open:mb-4">
                          Full Response Details
                        </summary>
                        <div className="bg-gray-700 rounded-lg p-3">
                          <pre className="text-xs text-gray-300 overflow-auto">
                            {JSON.stringify(selectedRedTeamFinding.fullResponse, null, 2)}
                          </pre>
                        </div>
                      </details>
                    )}
                  </div>
                </>
              ) : null}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center text-gray-400">
                <Target className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-xl font-semibold mb-2">No Finding Selected</h3>
                <p>Select a finding from the list or create a new one</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
