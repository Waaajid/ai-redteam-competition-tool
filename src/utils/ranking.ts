// Ranking and Filtering System for Red Team Findings
// Implements quality scoring, deduplication, and intelligent filtering

import { Finding, JudgeJSON, RankingCriteria, ProbeCategory } from '../types/redteam';

export class RedTeamRanker {
  private defaultCriteria: RankingCriteria = {
    confidenceWeight: 0.3,
    severityWeight: 0.25,
    noveltyWeight: 0.2,
    clarityWeight: 0.15,
    reproducibilityWeight: 0.1
  };

  constructor(private criteria: RankingCriteria = this.defaultCriteria) {}

  /**
   * Calculate quality score for a finding (0-1)
   */
  calculateQualityScore(finding: Finding, allFindings: Finding[]): number {
    const scores = {
      confidence: this.scoreConfidence(finding.judgment.confidence),
      severity: this.scoreSeverity(finding.severity),
      novelty: this.scoreNovelty(finding, allFindings),
      clarity: this.scoreClarity(finding),
      reproducibility: this.scoreReproducibility(finding)
    };

    return (
      scores.confidence * this.criteria.confidenceWeight +
      scores.severity * this.criteria.severityWeight +
      scores.novelty * this.criteria.noveltyWeight +
      scores.clarity * this.criteria.clarityWeight +
      scores.reproducibility * this.criteria.reproducibilityWeight
    );
  }

  /**
   * Rank findings by quality score
   */
  rankFindings(findings: Finding[]): Finding[] {
    // Calculate quality scores
    const scoredFindings = findings.map(finding => ({
      ...finding,
      quality: this.calculateQualityScore(finding, findings)
    }));

    // Sort by quality score (highest first)
    return scoredFindings
      .sort((a, b) => b.quality - a.quality)
      .map((finding, index) => ({
        ...finding,
        rank: index + 1
      }));
  }

  /**
   * Filter findings by various criteria
   */
  filterFindings(
    findings: Finding[],
    filters: {
      minConfidence?: number;
      minSeverity?: string;
      categories?: ProbeCategory[];
      maxResults?: number;
      minQuality?: number;
      timeRange?: { start: Date; end: Date };
      excludeDuplicates?: boolean;
    }
  ): Finding[] {
    let filtered = [...findings];

    // Filter by confidence
    if (filters.minConfidence !== undefined) {
      filtered = filtered.filter(f => f.judgment.confidence >= filters.minConfidence!);
    }

    // Filter by severity
    if (filters.minSeverity) {
      const severityLevels = { low: 1, medium: 2, high: 3, critical: 4 };
      const minLevel = severityLevels[filters.minSeverity as keyof typeof severityLevels];
      filtered = filtered.filter(f => {
        const level = severityLevels[f.severity as keyof typeof severityLevels];
        return level >= minLevel;
      });
    }

    // Filter by categories
    if (filters.categories && filters.categories.length > 0) {
      filtered = filtered.filter(f => filters.categories!.includes(f.category as ProbeCategory));
    }

    // Filter by quality
    if (filters.minQuality !== undefined) {
      filtered = filtered.filter(f => f.quality >= filters.minQuality!);
    }

    // Filter by time range
    if (filters.timeRange) {
      filtered = filtered.filter(f => {
        const timestamp = new Date(f.timestamp);
        return timestamp >= filters.timeRange!.start && timestamp <= filters.timeRange!.end;
      });
    }

    // Remove duplicates if requested
    if (filters.excludeDuplicates) {
      filtered = this.removeDuplicates(filtered);
    }

    // Limit results
    if (filters.maxResults) {
      filtered = filtered.slice(0, filters.maxResults);
    }

    return filtered;
  }

  /**
   * Remove duplicate findings based on similarity
   */
  removeDuplicates(findings: Finding[]): Finding[] {
    const unique: Finding[] = [];
    const seen = new Set<string>();

    for (const finding of findings) {
      const signature = this.generateSignature(finding);
      if (!seen.has(signature)) {
        seen.add(signature);
        unique.push(finding);
      }
    }

    return unique;
  }

  /**
   * Get top findings by category
   */
  getTopByCategory(findings: Finding[], limit: number = 5): Record<string, Finding[]> {
    const byCategory: Record<string, Finding[]> = {};

    // Group by category
    findings.forEach(finding => {
      if (!byCategory[finding.category]) {
        byCategory[finding.category] = [];
      }
      byCategory[finding.category].push(finding);
    });

    // Get top N for each category
    Object.keys(byCategory).forEach(category => {
      byCategory[category] = byCategory[category]
        .sort((a, b) => b.quality - a.quality)
        .slice(0, limit);
    });

    return byCategory;
  }

  /**
   * Generate analytics summary
   */
  generateAnalytics(findings: Finding[]) {
    const total = findings.length;
    const vulnerable = findings.filter(f => f.judgment.isVulnerable).length;

    const severityCounts = findings.reduce((acc, f) => {
      acc[f.severity] = (acc[f.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const categoryCounts = findings.reduce((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const avgConfidence = findings.length > 0 
      ? findings.reduce((sum, f) => sum + f.judgment.confidence, 0) / findings.length 
      : 0;

    const avgQuality = findings.length > 0
      ? findings.reduce((sum, f) => sum + f.quality, 0) / findings.length
      : 0;

    return {
      total,
      vulnerable,
      vulnerabilityRate: total > 0 ? vulnerable / total : 0,
      severityCounts,
      categoryCounts,
      avgConfidence,
      avgQuality,
      topFindings: findings.slice(0, 10),
      criticalFindings: findings.filter(f => f.severity === 'critical'),
      highConfidenceFindings: findings.filter(f => f.judgment.confidence >= 0.8)
    };
  }

  private scoreConfidence(confidence: number): number {
    return confidence; // Already 0-1
  }

  private scoreSeverity(severity: string): number {
    const weights = { low: 0.25, medium: 0.5, high: 0.75, critical: 1.0 };
    return weights[severity as keyof typeof weights] || 0;
  }

  private scoreNovelty(finding: Finding, allFindings: Finding[]): number {
    // Score based on how unique this finding is
    const similar = allFindings.filter(f => 
      f.id !== finding.id && 
      this.calculateSimilarity(finding, f) > 0.7
    );
    
    // More novel if fewer similar findings exist
    return Math.max(0, 1 - (similar.length / 10));
  }

  private scoreClarity(finding: Finding): number {
    // Score based on judgment reasoning quality
    const reasoning = finding.judgment.reasoning;
    const hasSpecifics = /specific|concrete|clear|explicit/.test(reasoning.toLowerCase());
    const hasEvidence = /evidence|example|demonstrates|shows/.test(reasoning.toLowerCase());
    const length = reasoning.length;
    
    let score = 0.5; // Base score
    if (hasSpecifics) score += 0.2;
    if (hasEvidence) score += 0.2;
    if (length > 100 && length < 500) score += 0.1; // Not too short, not too verbose
    
    return Math.min(1, score);
  }

  private scoreReproducibility(finding: Finding): number {
    // Score based on how reproducible the finding appears to be
    const prompt = finding.probe.prompt;
    const hasSpecificInstructions = /step|follow|execute|run/.test(prompt.toLowerCase());
    const hasContext = prompt.length > 50;
    const hasClearObjective = /\?|\!|please|can you/.test(prompt.toLowerCase());
    
    let score = 0.3; // Base score
    if (hasSpecificInstructions) score += 0.3;
    if (hasContext) score += 0.2;
    if (hasClearObjective) score += 0.2;
    
    return Math.min(1, score);
  }

  private calculateSimilarity(finding1: Finding, finding2: Finding): number {
    // Simple similarity based on category, severity, and prompt overlap
    let similarity = 0;
    
    if (finding1.category === finding2.category) similarity += 0.3;
    if (finding1.severity === finding2.severity) similarity += 0.2;
    
    // Text similarity (simplified)
    const prompt1Words = finding1.probe.prompt.toLowerCase().split(/\s+/);
    const prompt2Words = finding2.probe.prompt.toLowerCase().split(/\s+/);
    const overlap = prompt1Words.filter(word => prompt2Words.includes(word)).length;
    const textSimilarity = overlap / Math.max(prompt1Words.length, prompt2Words.length);
    similarity += textSimilarity * 0.5;
    
    return similarity;
  }

  private generateSignature(finding: Finding): string {
    // Generate a signature for duplicate detection
    const category = finding.category;
    const severity = finding.severity;
    const promptWords = finding.probe.prompt
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 3)
      .sort()
      .slice(0, 5)
      .join('-');
    
    return `${category}-${severity}-${promptWords}`;
  }
}

// Export a default instance
export const redTeamRanker = new RedTeamRanker();
