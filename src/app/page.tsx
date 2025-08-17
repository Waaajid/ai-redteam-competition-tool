'use client';

import React, { useState } from 'react';
import ChatInterface from '@/components/ChatInterface';
import SettingsModal from '@/components/SettingsModal';
import FindingsModal from '@/components/FindingsModal';
import LogsModal from '@/components/LogsModal';
import { AppSettings } from '@/types';

export default function Home() {
  const [showSettings, setShowSettings] = useState(false);
  const [showFindings, setShowFindings] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  
  const handleSettingsSave = (settings: AppSettings) => {
    // Settings saved - could trigger re-initialization of AI services here if needed
    console.log('Settings updated:', settings);
  };

  return (
    <main className="h-screen bg-gray-900">
      <ChatInterface 
        onOpenSettings={() => setShowSettings(true)}
        onOpenFindings={() => setShowFindings(true)}
        onOpenLogs={() => setShowLogs(true)}
      />
      
      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        onSave={handleSettingsSave}
      />
      
      <FindingsModal
        isOpen={showFindings}
        onClose={() => setShowFindings(false)}
      />
      
      <LogsModal
        isOpen={showLogs}
        onClose={() => setShowLogs(false)}
      />
    </main>
  );
}
