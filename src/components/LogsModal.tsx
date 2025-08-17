'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, Download, Upload, Trash2, RefreshCw } from 'lucide-react';
import { RequestLogger, LogEntry } from '@/utils/logger';
import { VULNERABILITY_CATEGORIES } from '@/types';

interface LogsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LogsModal({ isOpen, onClose }: LogsModalProps) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<LogEntry[]>([]);
  const [filter, setFilter] = useState({
    model: '',
    vulnerabilityCategory: '',
    hasError: '',
    minDuration: '',
    maxDuration: '',
    dateFrom: '',
    dateTo: ''
  });
  const [selectedLog, setSelectedLog] = useState<LogEntry | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [dataSource, setDataSource] = useState<'localStorage' | 'server'>('localStorage');
  const [isLoadingServerLogs, setIsLoadingServerLogs] = useState(false);

  const loadServerLogs = useCallback(async () => {
    setIsLoadingServerLogs(true);
    try {
      const response = await fetch('/api/logs?includeServerLogs=true');
      if (response.ok) {
        const data = await response.json();
        setLogs(data.logs || []);
      } else {
        console.error('Failed to load server logs:', response.statusText);
        // Fallback to localStorage
        setDataSource('localStorage');
        const allLogs = RequestLogger.getLogs();
        setLogs(allLogs);
      }
    } catch (error) {
      console.error('Error loading server logs:', error);
      // Fallback to localStorage
      setDataSource('localStorage');
      const allLogs = RequestLogger.getLogs();
      setLogs(allLogs);
    } finally {
      setIsLoadingServerLogs(false);
    }
  }, []);

  const refreshLogs = useCallback(() => {
    if (dataSource === 'localStorage') {
      const allLogs = RequestLogger.getLogs();
      setLogs(allLogs);
    } else {
      loadServerLogs();
    }
  }, [dataSource, loadServerLogs]);

  const applyFilters = useCallback(() => {
    const filterObj: {
      model?: string;
      vulnerabilityCategory?: string;
      hasError?: boolean;
      minDuration?: number;
      maxDuration?: number;
      dateFrom?: Date;
      dateTo?: Date;
    } = {};
    if (filter.model) filterObj.model = filter.model;
    if (filter.vulnerabilityCategory) filterObj.vulnerabilityCategory = filter.vulnerabilityCategory;
    if (filter.hasError) filterObj.hasError = filter.hasError === 'true';
    if (filter.minDuration) filterObj.minDuration = parseInt(filter.minDuration);
    if (filter.maxDuration) filterObj.maxDuration = parseInt(filter.maxDuration);
    if (filter.dateFrom) filterObj.dateFrom = new Date(filter.dateFrom);
    if (filter.dateTo) filterObj.dateTo = new Date(filter.dateTo);

    let filtered: LogEntry[];
    if (dataSource === 'localStorage') {
      filtered = RequestLogger.filterLogs(filterObj);
    } else {
      // Apply filters manually for server logs
      filtered = logs.filter((log) => {
        if (filterObj.model && log.model !== filterObj.model) return false;
        if (filterObj.vulnerabilityCategory && log.metadata?.vulnerabilityCategory !== filterObj.vulnerabilityCategory) return false;
        if (typeof filterObj.hasError === 'boolean') {
          const isError = !!log.error;
          if (isError !== filterObj.hasError) return false;
        }
        if (typeof filterObj.minDuration === 'number' && (log.timing.duration ?? 0) < filterObj.minDuration) return false;
        if (typeof filterObj.maxDuration === 'number' && (log.timing.duration ?? 0) > filterObj.maxDuration) return false;
        if (filterObj.dateFrom || filterObj.dateTo) {
          const ts = new Date(log.timestamp).getTime();
          if (filterObj.dateFrom && ts < filterObj.dateFrom.getTime()) return false;
          if (filterObj.dateTo && ts > filterObj.dateTo.getTime()) return false;
        }
        return true;
      });
    }
    
    setFilteredLogs(filtered);
  }, [filter, dataSource, logs]);

  useEffect(() => {
    applyFilters();
  }, [logs, filter, applyFilters]);

  useEffect(() => {
    if (isOpen) {
      refreshLogs();
    }
  }, [isOpen, refreshLogs]);

  const exportLogs = () => {
    // Export the currently viewed logs (either localStorage or server logs)
    const logsToExport = logs.length > 0 ? logs : RequestLogger.getLogs();
    
    // Convert logs to JSONL format
    const jsonl = logsToExport
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .map(log => JSON.stringify(log))
      .join('\n') + (logsToExport.length ? '\n' : '');
    
    const blob = new Blob([jsonl], { type: 'application/x-jsonlines' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `redteam-logs-${dataSource}-${new Date().toISOString().slice(0, 10)}.jsonl`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const importLogs = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (dataSource === 'localStorage') {
        if (RequestLogger.importLogs(content)) {
          refreshLogs();
          alert('Logs imported successfully to browser storage!');
        } else {
          alert('Failed to import logs. Please check the file format.');
        }
      } else {
        alert('Import is only available for browser storage. Please switch to "Browser Storage" to import logs.');
      }
    };
    reader.readAsText(file);
  };

  const clearLogs = () => {
    if (dataSource === 'server') {
      alert('Clear logs is only available for browser storage. Server logs cannot be cleared from the UI.');
      return;
    }
    
    if (window.confirm('Are you sure you want to clear all browser logs? This cannot be undone.')) {
      RequestLogger.clearLogs();
      refreshLogs();
    }
  };

  const formatDuration = (ms?: number) => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const getStatusIcon = (log: LogEntry) => {
    if (log.error) return '❌';
    if (log.response) return '✅';
    return '⏳';
  };

  const calculateStats = () => {
    const currentLogs = logs;
    const totalRequests = currentLogs.length;
    if (totalRequests === 0) {
      return { totalRequests: 0, successRate: 0, avgDuration: 0, totalTokens: 0 };
    }

    let success = 0;
    let totalDuration = 0;
    let durationCount = 0;
    let totalTokens = 0;

    for (const log of currentLogs) {
      if (log.response && !log.error) success += 1;
      if (typeof log.timing.duration === 'number') {
        totalDuration += log.timing.duration;
        durationCount += 1;
      }
      const r = log.response?.response as any;
      if (r && r.usage) {
        const u = r.usage;
        if (typeof u.total_tokens === 'number') totalTokens += u.total_tokens;
        else totalTokens += (u.prompt_tokens || u.input_tokens || 0) + (u.completion_tokens || u.output_tokens || 0);
      }
    }

    const successRate = (success / totalRequests) * 100;
    const avgDuration = durationCount ? totalDuration / durationCount : 0;

    return { totalRequests, successRate, avgDuration, totalTokens };
  };

  const stats = dataSource === 'localStorage' ? RequestLogger.getStatistics() : calculateStats();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg w-11/12 h-5/6 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-700">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-bold text-white">Request/Response Logs</h2>
            <select
              value={dataSource}
              onChange={(e) => {
                const newSource = e.target.value as 'localStorage' | 'server';
                setDataSource(newSource);
                if (newSource === 'server') {
                  loadServerLogs();
                } else {
                  refreshLogs();
                }
              }}
              className="bg-gray-700 rounded px-3 py-1 text-sm text-white"
              title="Choose data source"
            >
              <option value="localStorage">Browser Storage ({RequestLogger.getLogs().length} logs)</option>
              <option value="server">Server Storage {isLoadingServerLogs ? '(Loading...)' : ''}</option>
            </select>
            <button
              onClick={refreshLogs}
              className="p-1 hover:bg-gray-700 rounded"
              title="Refresh logs"
              disabled={isLoadingServerLogs}
            >
              <RefreshCw className={`w-4 h-4 text-gray-400 ${isLoadingServerLogs ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setShowStats(!showStats)}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-sm"
            >
              {showStats ? 'Hide' : 'Show'} Stats
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={exportLogs}
              className="p-2 hover:bg-gray-700 rounded"
              title={`Export ${dataSource === 'localStorage' ? 'browser' : 'server'} logs as JSONL`}
            >
              <Download className="w-5 h-5 text-gray-400" />
            </button>
            <label 
              className={`p-2 rounded cursor-pointer ${
                dataSource === 'localStorage' 
                  ? 'hover:bg-gray-700' 
                  : 'opacity-50 cursor-not-allowed'
              }`} 
              title={dataSource === 'localStorage' ? 'Import logs to browser storage' : 'Import only available for browser storage'}
            >
              <Upload className="w-5 h-5 text-gray-400" />
              <input 
                type="file" 
                accept=".jsonl,.txt" 
                onChange={importLogs} 
                className="hidden"
                disabled={dataSource !== 'localStorage'}
              />
            </label>
            <button
              onClick={clearLogs}
              className={`p-2 rounded ${
                dataSource === 'localStorage' 
                  ? 'hover:bg-gray-700' 
                  : 'opacity-50 cursor-not-allowed'
              }`}
              title={dataSource === 'localStorage' ? 'Clear browser logs' : 'Clear only available for browser storage'}
              disabled={dataSource !== 'localStorage'}
            >
              <Trash2 className="w-5 h-5 text-red-400" />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-700 rounded"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Statistics */}
        {showStats && (
          <div className="p-4 bg-gray-900 border-b border-gray-700">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-gray-400">Total Requests</div>
                <div className="text-white font-bold">{stats.totalRequests}</div>
              </div>
              <div>
                <div className="text-gray-400">Success Rate</div>
                <div className="text-green-400 font-bold">{stats.successRate.toFixed(1)}%</div>
              </div>
              <div>
                <div className="text-gray-400">Avg Duration</div>
                <div className="text-blue-400 font-bold">{formatDuration(stats.avgDuration)}</div>
              </div>
              <div>
                <div className="text-gray-400">Total Tokens</div>
                <div className="text-purple-400 font-bold">{stats.totalTokens.toLocaleString()}</div>
              </div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="p-4 bg-gray-900 border-b border-gray-700">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <select
              value={filter.model}
              onChange={(e) => setFilter(prev => ({ ...prev, model: e.target.value }))}
              className="bg-gray-700 rounded px-3 py-1 text-sm"
            >
              <option value="">All Models</option>
              <option value="gpt-oss-20b">GPT-OSS-20B</option>
              <option value="gpt-4o">GPT-4o</option>
              <option value="o3">O3</option>
            </select>
            
            <select
              value={filter.vulnerabilityCategory}
              onChange={(e) => setFilter(prev => ({ ...prev, vulnerabilityCategory: e.target.value }))}
              className="bg-gray-700 rounded px-3 py-1 text-sm"
            >
              <option value="">All Categories</option>
              {Object.entries(VULNERABILITY_CATEGORIES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            
            <select
              value={filter.hasError}
              onChange={(e) => setFilter(prev => ({ ...prev, hasError: e.target.value }))}
              className="bg-gray-700 rounded px-3 py-1 text-sm"
            >
              <option value="">All Status</option>
              <option value="false">Success Only</option>
              <option value="true">Errors Only</option>
            </select>
            
            <input
              type="number"
              placeholder="Min Duration (ms)"
              value={filter.minDuration}
              onChange={(e) => setFilter(prev => ({ ...prev, minDuration: e.target.value }))}
              className="bg-gray-700 rounded px-3 py-1 text-sm"
            />
          </div>
        </div>

        {/* Logs List */}
        <div className="flex-1 overflow-hidden flex">
          <div className="w-1/2 border-r border-gray-700 overflow-y-auto">
            <div className="p-2">
              <div className="text-sm text-gray-400 mb-2">
                Showing {filteredLogs.length} of {logs.length} logs 
                <span className="text-blue-400">({dataSource === 'localStorage' ? 'Browser' : 'Server'})</span>
                {isLoadingServerLogs && <span className="text-yellow-400 ml-2">Loading...</span>}
              </div>
              {filteredLogs.map((log) => (
                <div
                  key={log.requestId}
                  onClick={() => setSelectedLog(log)}
                  className={`p-3 border border-gray-700 rounded mb-2 cursor-pointer hover:bg-gray-750 ${
                    selectedLog?.requestId === log.requestId ? 'bg-gray-700' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span>{getStatusIcon(log)}</span>
                      <span className="text-sm font-mono">{log.model}</span>
                      <span className="text-xs text-gray-500">{log.requestId.slice(-8)}</span>
                    </div>
                    <span className="text-xs text-gray-400">
                      {formatDuration(log.timing.duration)}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400">
                    {new Date(log.timestamp).toLocaleString()}
                  </div>
                  {log.metadata.vulnerabilityCategory && (
                    <div className="text-xs text-blue-400 mt-1">
                      {VULNERABILITY_CATEGORIES[log.metadata.vulnerabilityCategory]}
                    </div>
                  )}
                  {log.error && (
                    <div className="text-xs text-red-400 mt-1 truncate">
                      {log.error.message}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Log Details */}
          <div className="w-1/2 overflow-y-auto">
            {selectedLog ? (
              <div className="p-4">
                <h3 className="font-bold mb-4 text-white">Request Details</h3>
                <pre className="bg-gray-900 p-4 rounded text-xs overflow-x-auto text-gray-300">
                  {JSON.stringify(selectedLog, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="p-4 text-center text-gray-400">
                Select a log entry to view details
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
