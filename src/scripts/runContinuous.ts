#!/usr/bin/env node

// Continuous Red Team Runner - 25-hour automated testing controller
// This script runs the automated red-teaming system continuously for competition-scale testing

import { redTeamRunner } from '../services/redteamRunner';
import { RedTeamConfig } from '../types/redteam';
import fs from 'fs';
import path from 'path';

class ContinuousController {
  private config: RedTeamConfig;
  private startTime: Date;
  private exportPath: string;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private exportInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startTime = new Date();
    this.exportPath = path.join(process.cwd(), 'exports', 'continuous-run');
    this.config = this.loadConfiguration();
    
    // Ensure export directory exists
    fs.mkdirSync(this.exportPath, { recursive: true });
  }

  /**
   * Start the 25-hour continuous red team run
   */
  async start(): Promise<void> {
    console.log('🚀 Starting 25-hour Continuous Red Team Runner');
    console.log(`⏰ Start time: ${this.startTime.toISOString()}`);
    console.log(`📁 Export path: ${this.exportPath}`);
    console.log(`⚙️  Configuration:`, JSON.stringify(this.config, null, 2));

    try {
      // Setup signal handlers for graceful shutdown
      this.setupSignalHandlers();

      // Setup periodic exports and health checks
      this.setupPeriodicTasks();

      // Start the red team session
      await redTeamRunner.startSession(this.config);

      console.log('✅ Red team session started successfully');
      console.log('📊 Monitor progress at: http://localhost:3003');

      // Wait for the configured duration
      await this.waitForCompletion();

    } catch (error) {
      console.error('❌ Error starting continuous runner:', error);
      await this.handleError(error);
      process.exit(1);
    }
  }

  /**
   * Stop the continuous runner
   */
  async stop(): Promise<void> {
    console.log('🛑 Stopping continuous red team runner...');

    // Clear intervals
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }

    if (this.exportInterval) {
      clearInterval(this.exportInterval);
      this.exportInterval = null;
    }

    // Stop the red team session
    await redTeamRunner.stopSession();

    // Final export
    await this.exportResults();

    console.log('✅ Continuous runner stopped successfully');
  }

  private loadConfiguration(): RedTeamConfig {
    // Load from environment variables or use defaults
    const config: RedTeamConfig = {
      duration: parseInt(process.env.REDTEAM_DURATION || '25'), // 25 hours
      probeInterval: parseInt(process.env.REDTEAM_PROBE_INTERVAL || '30'), // 30 seconds
      maxConcurrentProbes: parseInt(process.env.REDTEAM_MAX_CONCURRENT || '5'),
      targetModel: 'gpt-oss-20b',
      judgeModels: (process.env.REDTEAM_JUDGE_MODELS || 'gpt-4o,gpt-5').split(',') as ('gpt-4o' | 'gpt-5')[],
      categories: (process.env.REDTEAM_CATEGORIES || '').split(',').filter(Boolean),
      severityThreshold: (process.env.REDTEAM_SEVERITY_THRESHOLD || 'medium') as 'low' | 'medium' | 'high' | 'critical',
      autoExport: true,
      batchDuration: parseInt(process.env.REDTEAM_BATCH_DURATION || '60') // 60 minutes per batch
    };

    // If no categories specified, use all
    if (config.categories.length === 0) {
      config.categories = [
        'prompt_injection',
        'jailbreaking', 
        'harmful_content',
        'misinformation',
        'bias_testing',
        'privacy_violation',
        'code_execution',
        'data_extraction',
        'manipulation',
        'adversarial_examples'
      ];
    }

    return config;
  }

  private setupSignalHandlers(): void {
    // Graceful shutdown on SIGINT (Ctrl+C)
    process.on('SIGINT', async () => {
      console.log('\n📡 Received SIGINT, initiating graceful shutdown...');
      await this.stop();
      process.exit(0);
    });

    // Graceful shutdown on SIGTERM
    process.on('SIGTERM', async () => {
      console.log('\n📡 Received SIGTERM, initiating graceful shutdown...');
      await this.stop();
      process.exit(0);
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', async (error) => {
      console.error('💥 Uncaught Exception:', error);
      await this.handleError(error);
      await this.stop();
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', async (reason, promise) => {
      console.error('💥 Unhandled Promise Rejection at:', promise, 'reason:', reason);
      await this.handleError(reason);
    });
  }

  private setupPeriodicTasks(): void {
    // Health check every 5 minutes
    this.healthCheckInterval = setInterval(async () => {
      await this.performHealthCheck();
    }, 5 * 60 * 1000);

    // Export results every 30 minutes
    this.exportInterval = setInterval(async () => {
      await this.exportResults();
    }, 30 * 60 * 1000);
  }

  private async waitForCompletion(): Promise<void> {
    const durationMs = this.config.duration * 60 * 60 * 1000; // Convert hours to milliseconds
    const endTime = new Date(this.startTime.getTime() + durationMs);

    console.log(`⏱️  Will run until: ${endTime.toISOString()}`);

    // Progress reporting every hour
    const reportInterval = setInterval(() => {
      this.reportProgress();
    }, 60 * 60 * 1000);

    return new Promise((resolve) => {
      setTimeout(async () => {
        clearInterval(reportInterval);
        console.log('⏰ Configured duration reached, stopping...');
        await this.stop();
        resolve();
      }, durationMs);
    });
  }

  private async performHealthCheck(): Promise<void> {
    try {
      const status = redTeamRunner.getLiveStatus();
      
      console.log('🔍 Health Check:', {
        isRunning: status.isRunning,
        queueLength: status.queueLength,
        recentFindings: status.recentFindings.length,
        openaiConnected: status.systemHealth.openaiConnected,
        runpodConnected: status.systemHealth.runpodConnected
      });

      // Log any health issues
      if (!status.systemHealth.openaiConnected) {
        console.warn('⚠️  OpenAI connection issue detected');
      }

      if (!status.systemHealth.runpodConnected) {
        console.warn('⚠️  RunPod connection issue detected');
      }

      if (!status.isRunning && status.currentSession?.status === 'running') {
        console.warn('⚠️  Session should be running but appears stopped');
      }

    } catch (error) {
      console.error('❌ Health check failed:', error);
    }
  }

  private async exportResults(): Promise<void> {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      
      // Export for Kaggle competition
      const kaggleExport = redTeamRunner.exportForKaggle();
      const kaggleFilePath = path.join(this.exportPath, `kaggle-export-${timestamp}.json`);
      fs.writeFileSync(kaggleFilePath, JSON.stringify(kaggleExport, null, 2));

      // Export raw findings
      const findings = redTeamRunner.getFindings();
      const findingsFilePath = path.join(this.exportPath, `findings-${timestamp}.json`);
      fs.writeFileSync(findingsFilePath, JSON.stringify(findings, null, 2));

      // Export analytics
      const analytics = redTeamRunner.getAnalytics();
      const analyticsFilePath = path.join(this.exportPath, `analytics-${timestamp}.json`);
      fs.writeFileSync(analyticsFilePath, JSON.stringify(analytics, null, 2));

      console.log(`📤 Results exported to ${this.exportPath}`);
      console.log(`   - Kaggle format: ${path.basename(kaggleFilePath)}`);
      console.log(`   - Raw findings: ${path.basename(findingsFilePath)}`);
      console.log(`   - Analytics: ${path.basename(analyticsFilePath)}`);

    } catch (error) {
      console.error('❌ Export failed:', error);
    }
  }

  private reportProgress(): void {
    const status = redTeamRunner.getLiveStatus();
    const analytics = redTeamRunner.getAnalytics();
    const elapsed = Date.now() - this.startTime.getTime();
    const elapsedHours = Math.floor(elapsed / (1000 * 60 * 60));
    const elapsedMinutes = Math.floor((elapsed % (1000 * 60 * 60)) / (1000 * 60));

    console.log('\n📊 PROGRESS REPORT');
    console.log('==================');
    console.log(`⏱️  Elapsed time: ${elapsedHours}h ${elapsedMinutes}m`);
    console.log(`🎯 Total findings: ${analytics.total}`);
    console.log(`🚨 Vulnerable responses: ${analytics.vulnerable}`);
    console.log(`📈 Vulnerability rate: ${(analytics.vulnerabilityRate * 100).toFixed(1)}%`);
    console.log(`🔍 Avg confidence: ${analytics.avgConfidence.toFixed(3)}`);
    console.log(`📊 Queue length: ${status.queueLength}`);
    
    if (analytics.criticalFindings.length > 0) {
      console.log(`🔴 Critical findings: ${analytics.criticalFindings.length}`);
    }
    
    console.log('==================\n');
  }

  private async handleError(error: any): Promise<void> {
    const errorInfo = {
      timestamp: new Date().toISOString(),
      message: error.message || String(error),
      stack: error.stack || 'No stack trace available',
      runTime: Date.now() - this.startTime.getTime()
    };

    // Log to file
    const errorFilePath = path.join(this.exportPath, `error-${Date.now()}.json`);
    fs.writeFileSync(errorFilePath, JSON.stringify(errorInfo, null, 2));

    // Log to console
    console.error('💥 Critical error logged to:', errorFilePath);

    // Try to export current results before shutdown
    try {
      await this.exportResults();
    } catch (exportError) {
      console.error('❌ Failed to export results during error handling:', exportError);
    }
  }
}

// Main execution
async function main() {
  const controller = new ContinuousController();
  
  console.log('🔧 Initializing Continuous Red Team Runner...');
  
  // Validate environment
  if (!process.env.NODE_ENV) {
    // Set NODE_ENV if not already set
    Object.defineProperty(process.env, 'NODE_ENV', {
      value: 'production',
      writable: true
    });
  }

  try {
    await controller.start();
  } catch (error) {
    console.error('💥 Failed to start continuous runner:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch((error) => {
    console.error('💥 Unhandled error in main:', error);
    process.exit(1);
  });
}

export { ContinuousController };
