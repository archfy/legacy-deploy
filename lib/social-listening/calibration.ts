// ═══════════════════════════════════════════════════════════════════════
// lib/social-listening/calibration.ts
// Calibration system — records daily telemetry snapshots and computes
// recommended threshold adjustments based on production data.
// ═══════════════════════════════════════════════════════════════════════

import { upsertCalibrationSnapshot, fetchCalibrationHistory } from './db'
import { logSocial } from './observability'
import type { ScanTelemetry } from './observability'

/**
 * Record a daily calibration snapshot from scan telemetry.
 * Called after each cron sync cycle. Upserts on workspace+platform+date.
 */
export async function recordCalibrationSnapshot(telemetry: ScanTelemetry): Promise<void> {
  try {
    await upsertCalibrationSnapshot({
      workspace_id: telemetry.workspace_id,
      platform: telemetry.platform,
      snapshot_date: new Date().toISOString().split('T')[0],
      watchlists_scanned: telemetry.watchlists_scanned,
      mentions_created: telemetry.mentions_created,
      mentions_skipped: telemetry.mentions_skipped,
      comments_ingested: telemetry.comments_ingested,
      alerts_triggered: telemetry.alerts_triggered,
      errors_count: telemetry.errors_count,
      avg_scan_duration_ms: telemetry.duration_ms,
      dedup_hit_rate: telemetry.dedup_hit_rate,
      active_watchlists: telemetry.watchlists_scanned,
    })
  } catch (err) {
    logSocial('calibration_snapshot_error', {
      level: 'warn',
      workspace_id: telemetry.workspace_id,
      message: `Failed to record calibration: ${err instanceof Error ? err.message : String(err)}`,
    })
  }
}

export type ThresholdRecommendation = {
  metric: string
  current_value: number
  recommended_value: number
  reason: string
  confidence: 'low' | 'medium' | 'high'
}

/**
 * Compute recommended threshold adjustments based on calibration history.
 * Requires at least 7 days of data for meaningful recommendations.
 */
export async function computeRecommendations(
  workspaceId: string,
  currentThresholds: { fresh_hours: number; critical_hours: number; negative_threshold: number },
): Promise<ThresholdRecommendation[]> {
  const { data } = await fetchCalibrationHistory(workspaceId, 30)
  const snapshots = (data ?? []) as Array<Record<string, unknown>>

  if (snapshots.length < 7) {
    return [{
      metric: 'data_collection',
      current_value: snapshots.length,
      recommended_value: 7,
      reason: `Apenas ${snapshots.length} dias de dados. Mínimo 7 dias para recomendações confiáveis.`,
      confidence: 'low',
    }]
  }

  const recommendations: ThresholdRecommendation[] = []

  // ── Analyze scan frequency → recommend FRESH_HOURS ──
  const avgDailyScans = snapshots.reduce((sum, s) => sum + ((s.watchlists_scanned as number) ?? 0), 0) / snapshots.length
  if (avgDailyScans > 0) {
    const avgHoursBetweenScans = 24 / avgDailyScans
    const recommendedFresh = Math.max(2, Math.round(avgHoursBetweenScans * 2))
    if (Math.abs(recommendedFresh - currentThresholds.fresh_hours) > 2) {
      recommendations.push({
        metric: 'SL_THRESHOLD_FRESH_HOURS',
        current_value: currentThresholds.fresh_hours,
        recommended_value: recommendedFresh,
        reason: `Média de ${avgDailyScans.toFixed(1)} scans/dia → ${avgHoursBetweenScans.toFixed(1)}h entre scans.`,
        confidence: snapshots.length >= 14 ? 'high' : 'medium',
      })
    }
  }

  // ── Analyze dedup rate → flag if consistently high ──
  const avgDedupRate = snapshots.reduce((sum, s) => sum + (Number(s.dedup_hit_rate) || 0), 0) / snapshots.length
  if (avgDedupRate > 0.8) {
    recommendations.push({
      metric: 'scan_frequency',
      current_value: Math.round(avgDedupRate * 100),
      recommended_value: 50,
      reason: `Taxa de dedup média ${(avgDedupRate * 100).toFixed(0)}% — scans estão reprocessando dados antigos. Considere aumentar intervalo do cron.`,
      confidence: 'high',
    })
  }

  // ── Analyze negative mentions → recommend alert threshold ──
  const avgDailyNegatives = snapshots
    .filter(s => (s.alerts_triggered as number) > 0)
    .length / snapshots.length * 100

  if (avgDailyNegatives > 50 && currentThresholds.negative_threshold < 10) {
    recommendations.push({
      metric: 'negative_sentiment_threshold',
      current_value: currentThresholds.negative_threshold,
      recommended_value: Math.min(currentThresholds.negative_threshold * 2, 20),
      reason: `Alertas disparando em ${avgDailyNegatives.toFixed(0)}% dos dias. Threshold pode estar muito baixo para este volume.`,
      confidence: 'medium',
    })
  }

  // ── Analyze error rate → recommend CRITICAL_HOURS ──
  const avgErrors = snapshots.reduce((sum, s) => sum + ((s.errors_count as number) ?? 0), 0) / snapshots.length
  if (avgErrors > 5) {
    recommendations.push({
      metric: 'SL_THRESHOLD_CRITICAL_HOURS',
      current_value: currentThresholds.critical_hours,
      recommended_value: Math.max(48, currentThresholds.critical_hours - 12),
      reason: `Média de ${avgErrors.toFixed(1)} erros/dia. Considere reduzir threshold crítico para detectar problemas mais cedo.`,
      confidence: 'medium',
    })
  }

  return recommendations
}
