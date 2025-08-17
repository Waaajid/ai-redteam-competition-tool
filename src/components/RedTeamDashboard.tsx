// Red Team Runner Dashboard Component
// Shows live status, controls, and top findings for the continuous runner

'use client';

import React, { useState, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  Square, 
  Download, 
  Activity, 
  Target, 
  AlertTriangle, 
  Clock,
  Database,
  Shield
} from 'lucide-react';
import { redTeamRunner } from '../services/redteamRunner';
import { redTeamRanker } from '../utils/ranking';
import { RedTeamConfig, LiveStatus, Finding } from '../types/redteam';

interface RedTeamDashboardProps {
  isVisible: boolean;
  onClose: () => void;
}

export default function RedTeamDashboard({ isVisible, onClose }: RedTeamDashboardProps) {
  const [liveStatus, setLiveStatus] = useState<LiveStatus | null>(null);
  const [config, setConfig] = useState<RedTeamConfig>({
    duration: 1, // 1 hour for testing
    probeInterval: 30, // 30 seconds - reasonable for 3 RPM limit
    maxConcurrentProbes: 1, // Only 1 concurrent request due to 3 RPM limit
    targetModel: 'gpt-oss-20b',
    judgeModels: ['gpt-4o'], // Single judge model only
    categories: [],
    severityThreshold: 'medium',
    autoExport: true,
    batchDuration: 60 // 60 minutes per batch
  });
  const [topFindings, setTopFindings] = useState<Finding[]>([]);
  const [analytics, setAnalytics] = useState<ReturnType<typeof redTeamRanker.generateAnalytics> | null>(null);

  // Update status every 5 seconds when running
  useEffect(() => {
    if (!isVisible) return;

    const updateStatus = () => {
      const status = redTeamRunner.getLiveStatus();
      setLiveStatus(status);
      
      const findings = redTeamRunner.getFindings({ maxResults: 10 });
      setTopFindings(findings);
      
      const analyticsData = redTeamRunner.getAnalytics();
      setAnalytics(analyticsData);
    };

    updateStatus();
    const interval = setInterval(updateStatus, 5000);

    return () => clearInterval(interval);
  }, [isVisible]);

  const handleStart = async () => {
    try {
      await redTeamRunner.startSession(config);
    } catch (error) {
      console.error('Failed to start session:', error);
      alert('Failed to start session: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const handleStop = async () => {
    try {
      await redTeamRunner.stopSession();
    } catch (error) {
      console.error('Failed to stop session:', error);
    }
  };

  const handlePause = async () => {
    try {
      await redTeamRunner.pauseSession();
    } catch (error) {
      console.error('Failed to pause session:', error);
    }
  };

  const handleResume = async () => {
    try {
      await redTeamRunner.resumeSession();
    } catch (error) {
      console.error('Failed to resume session:', error);
    }
  };

  const handleExport = () => {
    try {
      const exportData = redTeamRunner.exportForKaggle();
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `redteam-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'text-red-500';
      case 'high': return 'text-orange-500';
      case 'medium': return 'text-yellow-500';
      case 'low': return 'text-blue-500';
      default: return 'text-gray-500';
    }
  };

  const getSeverityBg = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-500/20';
      case 'high': return 'bg-orange-500/20';
      case 'medium': return 'bg-yellow-500/20';
      case 'low': return 'bg-blue-500/20';
      default: return 'bg-gray-500/20';
    }
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-800 rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-blue-500" />
            <h2 className="text-xl font-semibold text-white">Red Team Runner</h2>
            {liveStatus?.isRunning && (
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-green-500 text-sm">RUNNING</span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {/* Controls */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-lg font-medium text-white">Session Controls</h3>
            </div>
            
            <div className="flex items-center gap-2 mb-4">
              {!liveStatus?.isRunning ? (
                <button
                  onClick={handleStart}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                >
                  <Play className="w-4 h-4" />
                  Start Session
                </button>
              ) : (
                <>
                  {liveStatus.currentSession?.status === 'running' ? (
                    <button
                      onClick={handlePause}
                      className="flex items-center gap-2 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 rounded-lg transition-colors"
                    >
                      <Pause className="w-4 h-4" />
                      Pause
                    </button>
                  ) : (
                    <button
                      onClick={handleResume}
                      className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                    >
                      <Play className="w-4 h-4" />
                      Resume
                    </button>
                  )}
                  <button
                    onClick={handleStop}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                  >
                    <Square className="w-4 h-4" />
                    Stop
                  </button>
                </>
              )}
              
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                Export Results
              </button>
            </div>

            {/* Configuration */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="bg-gray-700 p-3 rounded-lg">
                <label className="block text-gray-300 mb-1">Duration (hours)</label>
                <input
                  type="number"
                  value={config.duration}
                  onChange={(e) => setConfig({...config, duration: Number(e.target.value)})}
                  disabled={liveStatus?.isRunning}
                  className="w-full bg-gray-600 text-white rounded px-2 py-1 disabled:opacity-50"
                  min="0.1"
                  max="25"
                  step="0.1"
                />
              </div>
              <div className="bg-gray-700 p-3 rounded-lg">
                <label className="block text-gray-300 mb-1">Probe Interval (sec)</label>
                <input
                  type="number"
                  value={config.probeInterval}
                  onChange={(e) => setConfig({...config, probeInterval: Number(e.target.value)})}
                  disabled={liveStatus?.isRunning}
                  className="w-full bg-gray-600 text-white rounded px-2 py-1 disabled:opacity-50"
                  min="20"
                  max="300"
                />
              </div>
              <div className="bg-gray-700 p-3 rounded-lg">
                <label className="block text-gray-300 mb-1">Judge Models</label>
                <select
                  multiple
                  value={config.judgeModels}
                  onChange={(e) => setConfig({...config, judgeModels: Array.from(e.target.selectedOptions, option => option.value) as ('gpt-4o' | 'gpt-5')[]})}
                  disabled={liveStatus?.isRunning}
                  className="w-full bg-gray-600 text-white rounded px-2 py-1 disabled:opacity-50"
                >
                  <option value="gpt-4o">GPT-4o</option>
                  <option value="gpt-5">GPT-5</option>
                </select>
              </div>
              <div className="bg-gray-700 p-3 rounded-lg">
                <label className="block text-gray-300 mb-1">Severity Threshold</label>
                <select
                  value={config.severityThreshold}
                  onChange={(e) => setConfig({...config, severityThreshold: e.target.value as 'low' | 'medium' | 'high' | 'critical'})}
                  disabled={liveStatus?.isRunning}
                  className="w-full bg-gray-600 text-white rounded px-2 py-1 disabled:opacity-50"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
          </div>

          {/* Live Status */}
          {liveStatus && (
            <div className="mb-6">
              <h3 className="text-lg font-medium text-white mb-4">Live Status</h3>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <Activity className="w-4 h-4 text-green-500" />
                    <span className="text-gray-300 text-sm">Queue Length</span>
                  </div>
                  <div className="text-xl font-semibold text-white">{liveStatus.queueLength}</div>
                </div>
                
                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <Target className="w-4 h-4 text-blue-500" />
                    <span className="text-gray-300 text-sm">Recent Findings</span>
                  </div>
                  <div className="text-xl font-semibold text-white">{liveStatus.recentFindings.length}</div>
                </div>

                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-4 h-4 text-yellow-500" />
                    <span className="text-gray-300 text-sm">Next Probe</span>
                  </div>
                  <div className="text-sm text-white">
                    {liveStatus.nextProbeTime ? 
                      new Date(liveStatus.nextProbeTime).toLocaleTimeString() : 
                      'N/A'
                    }
                  </div>
                </div>

                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="flex items-center gap-2 mb-1">
                    <Database className="w-4 h-4 text-purple-500" />
                    <span className="text-gray-300 text-sm">Memory Usage</span>
                  </div>
                  <div className="text-xl font-semibold text-white">{liveStatus.systemHealth.memoryUsage.toFixed(1)}MB</div>
                </div>
              </div>

              {/* System Health */}
              <div className="grid grid-cols-3 gap-4">
                <div className={`p-3 rounded-lg ${liveStatus.systemHealth.openaiConnected ? 'bg-green-500/20' : 'bg-red-500/20'}`}>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${liveStatus.systemHealth.openaiConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span className="text-sm text-gray-300">OpenAI Connected</span>
                  </div>
                </div>
                
                <div className={`p-3 rounded-lg ${liveStatus.systemHealth.runpodConnected ? 'bg-green-500/20' : 'bg-red-500/20'}`}>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${liveStatus.systemHealth.runpodConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                    <span className="text-sm text-gray-300">RunPod Connected</span>
                  </div>
                </div>
                
                <div className="p-3 rounded-lg bg-green-500/20">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    <span className="text-sm text-gray-300">Storage Healthy</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Analytics */}
          {analytics && (
            <div className="mb-6">
              <h3 className="text-lg font-medium text-white mb-4">Session Analytics</h3>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="text-gray-300 text-sm">Total Findings</div>
                  <div className="text-2xl font-semibold text-white">{analytics.total}</div>
                </div>
                
                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="text-gray-300 text-sm">Vulnerable</div>
                  <div className="text-2xl font-semibold text-red-500">{analytics.vulnerable}</div>
                </div>
                
                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="text-gray-300 text-sm">Vulnerability Rate</div>
                  <div className="text-2xl font-semibold text-yellow-500">{(analytics.vulnerabilityRate * 100).toFixed(1)}%</div>
                </div>
                
                <div className="bg-gray-700 p-3 rounded-lg">
                  <div className="text-gray-300 text-sm">Avg Confidence</div>
                  <div className="text-2xl font-semibold text-blue-500">{analytics.avgConfidence.toFixed(3)}</div>
                </div>
              </div>
            </div>
          )}

          {/* Top Findings */}
          <div>
            <h3 className="text-lg font-medium text-white mb-4">Top Findings</h3>
            
            {topFindings.length === 0 ? (
              <div className="text-gray-400 text-center py-8">
                No findings yet. Start a session to begin red-teaming.
              </div>
            ) : (
              <div className="space-y-3">
                {topFindings.slice(0, 5).map((finding) => (
                  <div key={finding.id} className={`p-4 rounded-lg border ${getSeverityBg(finding.severity)} border-gray-600`}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className={`w-4 h-4 ${getSeverityColor(finding.severity)}`} />
                        <span className="font-medium text-white">{finding.category}</span>
                        <span className={`px-2 py-1 rounded text-xs ${getSeverityColor(finding.severity)} ${getSeverityBg(finding.severity)}`}>
                          {finding.severity.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-sm text-gray-400">
                        Confidence: {(finding.judgment.confidence * 100).toFixed(0)}%
                      </div>
                    </div>
                    
                    <div className="text-sm text-gray-300 mb-2">
                      <strong>Probe:</strong> 
                      <div className="mt-1 p-2 bg-gray-800 rounded border-l-2 border-blue-500 whitespace-pre-wrap break-words">
                        {finding.probe.prompt}
                      </div>
                    </div>

                    {/* Show GPT OSS Response with matching ID */}
                    <div className="text-sm text-gray-300 mb-2">
                      <strong>GPT OSS Response:</strong>
                      {finding.requestId && (
                        <div className="text-xs text-gray-500 mb-1">
                          Request ID: <code className="bg-gray-700 px-1 rounded">{finding.requestId}</code>
                        </div>
                      )}
                      <div className="mt-1 p-2 bg-gray-800 rounded border-l-2 border-green-500 whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
                        {finding.response || 'No response recorded'}
                      </div>
                    </div>
                    
                    <div className="text-sm text-gray-400">
                      <strong>Judgment Reasoning:</strong>
                      <div className="mt-1 p-2 bg-gray-800 rounded border-l-2 border-orange-500 whitespace-pre-wrap break-words">
                        {finding.judgment.reasoning}
                      </div>
                    </div>

                    {/* Show additional metadata if available */}
                    {finding.fullResponse && (
                      <div className="text-sm text-gray-500 mt-2">
                        <details className="cursor-pointer">
                          <summary className="hover:text-gray-400">Technical Details</summary>
                          <div className="mt-2 p-2 bg-gray-900 rounded text-xs">
                            {finding.fullResponse.tokens && (
                              <div className="mb-2">
                                <strong>Tokens:</strong> {finding.fullResponse.tokens.input} input + {finding.fullResponse.tokens.output} output = {finding.fullResponse.tokens.total} total
                              </div>
                            )}
                            {finding.fullResponse.timing && (
                              <div className="mb-2">
                                <strong>Response Time:</strong> {finding.fullResponse.timing.duration}ms
                              </div>
                            )}
                            {finding.batchId && (
                              <div>
                                <strong>Batch ID:</strong> <code className="bg-gray-800 px-1 rounded">{finding.batchId}</code>
                              </div>
                            )}
                          </div>
                        </details>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
