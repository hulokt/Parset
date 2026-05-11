/**
 * System Test Lab - Admin-only internal testing page
 * Runs a comprehensive test suite to verify product features and detect breakage.
 */

import React, { useState, useRef, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useIsAdmin } from '../hooks/useCatalogGlobal';
import { buildTestRegistry } from '../features/system-test-lab/testRegistry';
import { runTests, FILTERS, filterDisplayResults } from '../features/system-test-lab/testRunner';
import { sweepOrphanedTestRecords } from '../features/system-test-lab/cleanupHelpers';
import {
  exportJsonReport,
  exportMarkdownReport,
  getFailedTestList,
} from '../features/system-test-lab/reportExport';
import { formatDuration } from '../features/system-test-lab/testUtils';
import { CATEGORY_META, LEVEL_META, LEVELS } from '../features/system-test-lab/testCategories';
import { FEATURES } from '../features/system-test-lab/coverageManifest';
import { supabaseUrl } from '../lib/supabaseClient';
import {
  Play,
  Square,
  Filter,
  Download,
  Copy,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  Beaker,
  Shield,
  Database,
  Server,
} from 'lucide-react';

export default function SystemTestLab() {
  const { user } = useAuth();
  const { isAdmin, loading: adminLoading } = useIsAdmin();
  const [lastRun, setLastRun] = useState(null);
  const [running, setRunning] = useState(false);
  const [abortRef] = useState(() => ({ current: false }));
  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState(null);
  const [progress, setProgress] = useState({ index: 0, total: 0 });
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [expandedTest, setExpandedTest] = useState(null);
  const [runFilter, setRunFilter] = useState('all');
  const [displayFilter, setDisplayFilter] = useState('all');
  const [copyStatus, setCopyStatus] = useState('');
  const [lastRunId, setLastRunId] = useState(null);
  const [strictMode, setStrictMode] = useState(true);
  const [showCoverage, setShowCoverage] = useState(false);

  const userId = user?.id;

  const supabaseHost = useMemo(() => {
    if (!supabaseUrl) return '(not set)';
    try {
      return new URL(supabaseUrl).host;
    } catch {
      return supabaseUrl;
    }
  }, [supabaseUrl]);

  const { tests, runId } = useMemo(
    () => buildTestRegistry(userId, LEVELS.VERY_STRICT),
    [userId]
  );

  const testsById = useMemo(() => {
    const m = {};
    tests.forEach((t) => { m[t.id] = t; });
    return m;
  }, [tests]);

  const displayedResults = useMemo(
    () => filterDisplayResults(results, testsById, displayFilter),
    [results, testsById, displayFilter]
  );

  const categoryStats = useMemo(() => {
    const src = displayFilter && displayFilter !== 'all' ? displayedResults : results;
    return Object.keys(CATEGORY_META).reduce((acc, cat) => {
      const res = src.filter((r) => r.category === cat);
      const testCountInRegistry = tests.filter((t) => t.category === cat).length;
      acc[cat] = {
        ...CATEGORY_META[cat],
        testCount: res.length || testCountInRegistry,
        passed: res.filter((r) => r.status === 'passed').length,
        failed: res.filter((r) => r.status === 'failed').length,
        skipped: res.filter((r) => r.status === 'skipped').length,
        cleanupFailed: res.filter((r) => r.status === 'cleanup_failed').length,
        duration: res.reduce((s, r) => s + (r.duration || 0), 0),
      };
      return acc;
    }, {});
  }, [results, displayedResults, displayFilter, tests]);

  const getFilter = useCallback(() => {
    switch (runFilter) {
      case 'smoke':
        return FILTERS.smoke;
      case 'database':
        return FILTERS.database;
      case 'ui':
        return FILTERS.ui;
      case 'auth':
        return FILTERS.auth;
      case 'write':
        return FILTERS.write;
      case 'realSupabaseOnly':
        return FILTERS.realSupabaseOnly;
      case 'localOnlyOnly':
        return FILTERS.localOnlyOnly;
      case 'weakAssertionOnly':
        return FILTERS.weakAssertionOnly;
      default:
        return FILTERS.all;
    }
  }, [runFilter]);

  const handleRun = useCallback(async () => {
    if (!userId) return;
    setRunning(true);
    abortRef.current = false;
    setResults([]);
    setSummary(null);
    setProgress({ index: 0, total: 0 });

    try {
      const { results: res, summary: sum } = await runTests({
        tests,
        userId,
        runId,
        filter: getFilter(),
        strictMode,
        onProgress: (p) => {
          setProgress({ index: p.index, total: p.total });
          setResults([...p.completed]);
        },
        abortRef,
      });
      setResults(res);
      setSummary(sum);
      setLastRun(new Date().toISOString());
      setLastRunId(runId);
    } catch (err) {
      setSummary({
        total: results.length,
        passed: 0,
        failed: 1,
        skipped: 0,
        cleanupFailures: 0,
        duration: 0,
        error: err?.message,
      });
    } finally {
      setRunning(false);
      abortRef.current = false;
    }
  }, [userId, tests, runId, getFilter, abortRef, strictMode]);

  const handleAbort = useCallback(() => {
    abortRef.current = true;
  }, [abortRef]);

  const handleCleanupOnly = useCallback(async () => {
    if (!userId) return;
    setRunning(true);
    try {
      const cleanupRes = await sweepOrphanedTestRecords(userId);
      const failed = cleanupRes.filter((r) => !r.success);
      setSummary({
        total: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
        cleanupFailures: failed.length,
        duration: 0,
        cleanupResults: cleanupRes,
      });
      setLastRun(new Date().toISOString());
    } finally {
      setRunning(false);
    }
  }, [userId]);

  const handleExportJson = useCallback(() => {
    const json = exportJsonReport(
      summary || { total: 0, passed: 0, failed: 0, skipped: 0, cleanupFailures: 0, duration: 0 },
      Object.values(categoryStats),
      results
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `system-test-lab-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [summary, categoryStats, results]);

  const handleExportMd = useCallback(() => {
    const md = exportMarkdownReport(
      summary || { total: 0, passed: 0, failed: 0, skipped: 0, cleanupFailures: 0, duration: 0 },
      Object.values(categoryStats),
      results
    );
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `system-test-lab-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [summary, categoryStats, results]);

  const buildResultLines = useCallback((filteredResults) => {
    const lines = [];

    if (summary) {
      lines.push('=== RUN SUMMARY ===');
      lines.push(`Strict mode: ${summary.strictMode ? 'ON' : 'OFF'}`);
      lines.push(`Total run: ${summary.total}`);
      lines.push(`Skipped: ${summary.skipped}`);
      lines.push(`Real Supabase: ${summary.totalWithRealSupabaseCalls ?? 0}`);
      lines.push(`Local-only: ${summary.totalLocalOnly ?? 0}`);
      lines.push(`Write tests: ${summary.totalWriteTests ?? 0}`);
      lines.push(`Cleanup ops: ${summary.totalCleanupOps ?? 0}`);
      lines.push(`Cleanup failures: ${summary.totalCleanupFailures ?? 0}`);
      lines.push(`Passed: ${summary.passed}`);
      lines.push(`Passed honestly: ${summary.passedHonestly ?? summary.passed}`);
      lines.push(`Passed shallow: ${summary.passedShallow ?? 0}`);
      lines.push(`Failed: ${summary.failed}`);
      lines.push(`Failed (request error): ${summary.failedRequestError ?? 0}`);
      lines.push(`Failed (assertion): ${summary.failedAssertion ?? 0}`);
      lines.push(`Cleanup verified: ${summary.cleanupVerified ?? 0}`);
      lines.push(`Cleanup proof missing: ${summary.cleanupProofMissing ?? 0}`);
      lines.push(`Duration: ${formatDuration(summary.duration)}`);
      if (summary.error) lines.push(`Error: ${summary.error}`);
      lines.push('');
    }

    lines.push('=== ENVIRONMENT PROOF ===');
    lines.push(`Supabase URL host: ${supabaseHost}`);
    lines.push(`userId present: ${userId ? 'Yes' : 'No'}`);
    lines.push(`Current user id: ${userId || '(none)'}`);
    lines.push(`User is admin: ${isAdmin ? 'Yes' : 'No'}`);
    lines.push(`Test run id: ${lastRunId || runId || '(not run yet)'}`);
    lines.push('');

    lines.push('=== TEST RESULTS ===');
    lines.push('');

    filteredResults.forEach((r) => {
      lines.push(`--- ${r.name} [${r.id}] (${r.status}) ---`);
      lines.push('');
      lines.push(`Message: ${r.message ?? '-'}`);
      if (r.error) lines.push(r.error);
      lines.push('');

      if (r.proof) {
        lines.push('Request proof');
        lines.push(`Test ID: ${r.proof.testId}`);
        lines.push(`Feature: ${r.proof.featureId ?? '-'}`);
        lines.push(`Level: ${r.proof.level ?? '-'}`);
        lines.push(`Function: ${r.proof.functionUsed}`);
        lines.push(`Real Supabase call: ${r.proof.madeRealSupabaseCall ? 'Yes' : 'No'}`);
        lines.push(`Supabase method: ${r.proof.supabaseMethod ?? '-'}`);
        lines.push(`Resource: ${r.proof.resource ?? '-'}`);
        if (r.proof.verifies?.length > 0) lines.push(`Verifies: ${r.proof.verifies.join('; ')}`);
        if (r.proof.doesNotVerify?.length > 0) lines.push(`Does NOT verify: ${r.proof.doesNotVerify.join('; ')}`);
        lines.push(`Request start: ${r.proof.requestStart ?? '-'}`);
        lines.push(`Request end: ${r.proof.requestEnd ?? '-'}`);
        lines.push(`Duration (ms): ${r.proof.durationMs ?? '-'}`);
        lines.push(`Skipped: ${r.proof.skipped ? 'Yes' : 'No'}`);
        if (r.proof.skipped && r.proof.skipReason) lines.push(`Skip reason: ${r.proof.skipReason}`);
        lines.push(`userId present: ${r.proof.userIdPresent ? 'Yes' : 'No'}`);
        lines.push(`Cleanup ran: ${r.proof.cleanupRan ? 'Yes' : 'No'}`);
        if (r.proof.cleanupRan && r.proof.cleanupResult) {
          const cr = r.proof.cleanupResult;
          lines.push(`Cleanup result: ${cr.success ? 'OK' : cr.error || 'Failed'}`);
        }
        lines.push(`Assertion: ${r.proof.assertionLevel ?? r.proof.assertionStrength}`);
        lines.push('');
      }

      if (r.proof?.madeRealSupabaseCall && r.supabaseCalls?.length > 0) {
        lines.push('Live request proof');
        r.supabaseCalls.forEach((c) => {
          lines.push(`Call type: ${c.callType}`);
          lines.push(`Resource: ${c.resource}`);
          lines.push(`Real response: ${c.hasRealResponse ? 'Yes' : 'No'}`);
          lines.push(`Status: ${c.responseStatus}`);
          if (c.rowCount != null) lines.push(`Row count: ${c.rowCount}`);
          if (c.resultType != null) lines.push(`Result type: ${c.resultType}`);
          if (c.error) lines.push(`Error: ${c.error.message}${c.error.code ? ` (${c.error.code})` : ''}`);
        });
        lines.push('');
      }

      if (r.proof?.cleanupProof) {
        lines.push('Cleanup proof');
        const p = r.proof.cleanupProof;
        lines.push(`Start: ${p.startTime} End: ${p.endTime}`);
        lines.push(`Method: ${p.method} Table: ${p.table} Status: ${p.status} Row count: ${p.rowCount} Confirmed removed: ${p.confirmedRemoved}`);
      }
      if (r.proof?.cleanupCalls?.length > 0) {
        r.proof.cleanupCalls.forEach((c) => {
          lines.push(`Cleanup call: ${c.method} ${c.resource} ${c.responseStatus}${c.rowCount != null ? ` rows:${c.rowCount}` : ''}`);
        });
      }
      if (r.tablesTouched?.length > 0) lines.push(`Tables: ${r.tablesTouched.join(', ')}`);
      if (r.cleanupResult && !r.proof?.cleanupRan) {
        const cr = r.cleanupResult;
        lines.push(`Cleanup: ${cr.success ? 'OK' : cr.error}`);
      }

      if (r.logs?.length > 0) {
        lines.push('Logs');
        lines.push(JSON.stringify(r.logs, null, 2));
      }
      if (r.errorStack) {
        lines.push('Stack trace');
        lines.push(r.errorStack);
      }
      lines.push('');
    });

    return lines.join('\n');
  }, [summary, supabaseHost, userId, isAdmin, lastRunId, runId]);

  const handleCopyFailed = useCallback(() => {
    const failed = results.filter((r) => r.status === 'failed' || r.status === 'cleanup_failed');
    if (failed.length === 0) {
      navigator.clipboard.writeText('No failed tests');
      setCopyStatus('No failures');
      setTimeout(() => setCopyStatus(''), 2000);
      return;
    }
    navigator.clipboard.writeText(buildResultLines(failed));
    setCopyStatus(`Copied ${failed.length} failed!`);
    setTimeout(() => setCopyStatus(''), 2000);
  }, [results, buildResultLines]);

  const handleCopyAll = useCallback(() => {
    navigator.clipboard.writeText(buildResultLines(results));
    setCopyStatus('Copied all!');
    setTimeout(() => setCopyStatus(''), 2000);
  }, [results, buildResultLines]);

  if (adminLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="p-8 max-w-lg mx-auto">
        <div className="flex items-center gap-3 p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400">
          <Shield className="w-6 h-6 shrink-0" />
          <div>
            <p className="font-semibold">Access Denied</p>
            <p className="text-sm mt-1">System Test Lab is restricted to administrators only.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto" style={{ background: 'var(--cream)' }}>
      <div
        className="page-hero"
        style={{
          margin: 0,
          padding: 'var(--shell-pad-y) var(--shell-pad-x)',
          background: 'var(--cream)',
        }}
      >
        <div>
          <span className="eyebrow">Admin · System test lab</span>
          <h1 className="headline-lg">
            Diagnostics, run on the <em>record</em>.
          </h1>
          <p>
            A controlled bench for environment proofs, schema integrity,
            and end-to-end feature smoke tests.
          </p>
        </div>
      </div>
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Environment Proof Panel */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
            <Server className="w-4 h-4" />
            Environment Proof
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm font-mono">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-xs">Supabase URL host</span>
              <span className="text-slate-900 dark:text-white break-all">{supabaseHost}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-xs">userId present</span>
              <span className={userId ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                {userId ? 'Yes' : 'No'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-xs">Current user id</span>
              <span className="text-slate-900 dark:text-white truncate block max-w-[200px]" title={userId || ''}>
                {userId || '(none)'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-xs">User is admin</span>
              <span className={isAdmin ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}>
                {isAdmin ? 'Yes' : 'No'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-xs">Current test run id</span>
              <span className="text-slate-900 dark:text-white font-mono text-xs truncate block max-w-[200px]" title={lastRunId || runId || ''}>
                {lastRunId || runId || '(not run yet)'}
              </span>
            </div>
          </div>
        </div>

        {/* Section A: Header */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <Beaker className="w-8 h-8 text-amber-500" />
            </div>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">System Test Lab</h1>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                Internal testing harness. Runs real flows against Supabase and app logic to detect breakage.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Admin-only
                </span>
                {lastRun && (
                  <span className="text-slate-500 dark:text-slate-500">
                    Last run: {new Date(lastRun).toLocaleString()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section B: Run Controls */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Run Controls</h2>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleRun}
              disabled={running || !userId}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {running ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              Run all tests ({tests.length})
            </button>
            <span className="text-slate-500 text-sm">Run filter:</span>
            <select
              value={runFilter}
              onChange={(e) => setRunFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="all">All tests</option>
              <option value="smoke">Smoke only</option>
              <option value="auth">Auth only</option>
              <option value="write">Write tests only</option>
              <option value="realSupabaseOnly">Real Supabase tests only</option>
              <option value="localOnlyOnly">Local-only tests only</option>
              <option value="weakAssertionOnly">Weak assertion tests only</option>
            </select>
            <span className="text-slate-500 text-sm">Display:</span>
            <select
              value={displayFilter}
              onChange={(e) => setDisplayFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="all">All results</option>
              <option value="realSupabaseOnly">Real Supabase only</option>
              <option value="localOnlyOnly">Local-only only</option>
              <option value="weakAssertionOnly">Weak assertion only</option>
              <option value="skippedOnly">Skipped only</option>
              <option value="writeTestsOnly">Write tests only</option>
              <option value="cleanupFailuresOnly">Cleanup failures only</option>
            </select>
            {running && (
              <button
                onClick={handleAbort}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
              >
                <Square className="w-4 h-4" />
                Abort
              </button>
            )}
            <button
              onClick={handleCleanupOnly}
              disabled={running || !userId}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              Run cleanup only
            </button>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={strictMode}
                onChange={(e) => setStrictMode(e.target.checked)}
                disabled={running}
                className="rounded border-slate-300"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300">Strict mode</span>
            </label>
          </div>
          {running && (
            <p className="mt-2 text-sm text-slate-500">
              Running {progress.index} / {progress.total}...
            </p>
          )}
        </div>

        {/* Section E: Final Summary */}
        {summary && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
              <Database className="w-4 h-4" />
              Run Summary
              <span className="ml-auto text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400">
                {summary.strictMode ? 'strict mode ON' : 'strict mode OFF'}
              </span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-sm">
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-700/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">Total run</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{summary.total}</div>
              </div>
              <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-900/20">
                <div className="text-xs text-emerald-600 dark:text-emerald-400">Passed</div>
                <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{summary.passed}</div>
                {summary.passedHonestly !== undefined && summary.passedHonestly < summary.passed && (
                  <div className="text-xs text-emerald-600/70">{summary.passedHonestly} honestly</div>
                )}
              </div>
              <div className="p-2 rounded bg-red-50 dark:bg-red-900/20">
                <div className="text-xs text-red-600 dark:text-red-400">Failed</div>
                <div className="text-lg font-bold text-red-700 dark:text-red-300">{summary.failed}</div>
                {summary.failedRequestError > 0 && <div className="text-xs text-red-500">{summary.failedRequestError} request errors</div>}
                {summary.failedAssertion > 0 && <div className="text-xs text-rose-500">{summary.failedAssertion} assertion fails</div>}
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-700/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">Skipped</div>
                <div className="text-lg font-bold text-slate-600 dark:text-slate-400">{summary.skipped}</div>
              </div>
              {summary.passedShallow > 0 && (
                <div className="p-2 rounded bg-amber-50 dark:bg-amber-900/20">
                  <div className="text-xs text-amber-600 dark:text-amber-400">Passed shallow</div>
                  <div className="text-lg font-bold text-amber-700 dark:text-amber-300">{summary.passedShallow}</div>
                  <div className="text-xs text-amber-500">low confidence</div>
                </div>
              )}
              <div className="p-2 rounded bg-blue-50 dark:bg-blue-900/20">
                <div className="text-xs text-blue-600 dark:text-blue-400">Real Supabase calls</div>
                <div className="text-lg font-bold text-blue-700 dark:text-blue-300">{summary.totalWithRealSupabaseCalls ?? 0}</div>
                {(summary.totalLocalOnly ?? 0) > 0 && <div className="text-xs text-slate-400">{summary.totalLocalOnly} local-only</div>}
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-700/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">Cleanup verified</div>
                <div className="text-lg font-bold text-slate-700 dark:text-slate-300">{summary.cleanupVerified ?? 0}</div>
                {(summary.cleanupProofMissing ?? 0) > 0 && <div className="text-xs text-amber-500">{summary.cleanupProofMissing} missing</div>}
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-700/50">
                <div className="text-xs text-slate-500 dark:text-slate-400">Duration</div>
                <div className="text-lg font-bold text-slate-700 dark:text-slate-300">{formatDuration(summary.duration)}</div>
              </div>
            </div>
            {summary.error && (
              <p className="mt-2 text-sm text-red-600 dark:text-red-400">{summary.error}</p>
            )}
          </div>
        )}

        {/* Coverage Dashboard */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
          <button
            onClick={() => setShowCoverage((v) => !v)}
            className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-700/30"
          >
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Database className="w-4 h-4" />
              Coverage Manifest
              <span className="text-xs font-normal text-slate-400">{FEATURES.length} features mapped</span>
            </h2>
            {showCoverage ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          {showCoverage && (
            <div className="border-t border-slate-200 dark:border-slate-700">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-700/50">
                    <tr>
                      <th className="text-left p-2 text-slate-500">Feature</th>
                      <th className="text-left p-2 text-slate-500">Area</th>
                      <th className="text-left p-2 text-slate-500">Tables</th>
                      <th className="text-left p-2 text-slate-500">Risk</th>
                      <th className="text-left p-2 text-slate-500">Easy</th>
                      <th className="text-left p-2 text-slate-500">Medium</th>
                      <th className="text-left p-2 text-slate-500">Strict</th>
                      <th className="text-left p-2 text-slate-500">V.Strict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {FEATURES.map((f) => {
                      const allIds = Object.values(f.testIds || {}).flat();
                      const riskColor = { critical: 'text-red-600', high: 'text-amber-600', medium: 'text-blue-500', low: 'text-slate-400' }[f.riskLevel] || '';
                      return (
                        <tr key={f.featureId} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/20">
                          <td className="p-2 font-mono text-slate-700 dark:text-slate-300">{f.name}</td>
                          <td className="p-2 text-slate-500">{f.area}</td>
                          <td className="p-2 text-slate-400 max-w-[140px] truncate" title={f.tables?.join(', ')}>{f.tables?.slice(0, 2).join(', ')}{f.tables?.length > 2 ? '…' : ''}</td>
                          <td className={`p-2 font-semibold ${riskColor}`}>{f.riskLevel}</td>
                          {(['easy', 'medium', 'strict', 'very_strict']).map((lv) => (
                            <td key={lv} className="p-2">
                              {(f.testIds?.[lv] || []).length > 0
                                ? <span className="text-emerald-600 dark:text-emerald-400">✓ {f.testIds[lv].length}</span>
                                : <span className="text-slate-300 dark:text-slate-600">—</span>
                              }
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Section C/D: Category list and individual tests */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 p-4 border-b border-slate-200 dark:border-slate-700">
            Test Results
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {Object.entries(categoryStats)
              .filter(([, s]) => (s.testCount ?? 0) > 0)
              .sort((a, b) => (a[1].order || 0) - (b[1].order || 0))
              .map(([catId, stats]) => {
                const catResults = displayedResults.filter((r) => r.category === catId);
                const isExpanded = expandedCategory === catId;
                return (
                  <div key={catId}>
                    <button
                      onClick={() => setExpandedCategory(isExpanded ? null : catId)}
                      className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-700/50"
                    >
                      <div className="flex items-center gap-2">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-500" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-500" />
                        )}
                        <span className="font-medium">{stats.name}</span>
                        <span className="text-slate-500 text-sm">
                          {stats.testCount} tests · {stats.passed} passed · {stats.failed} failed
                          {stats.duration > 0 && ` · ${formatDuration(stats.duration)}`}
                        </span>
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50">
                        {(catResults.length > 0 ? catResults : tests.filter((t) => t.category === catId).map((t) => ({ id: t.id, name: t.name, category: t.category, status: 'pending', type: t.type, requiresCleanup: t.requiresCleanup, tablesTouched: t.tablesTouched || [], proof: null }))).map((r) => {
                          const exp = expandedTest === r.id;
                          const StatusIcon =
                            r.status === 'passed'
                              ? CheckCircle
                              : r.status === 'failed' || r.status === 'cleanup_failed'
                              ? XCircle
                              : r.status === 'skipped'
                              ? Clock
                              : Loader2;
                          return (
                            <div
                              key={r.id}
                              className="border-b border-slate-100 dark:border-slate-700/50 last:border-0"
                            >
                              <button
                                onClick={() => setExpandedTest(exp ? null : r.id)}
                                className="w-full flex items-center gap-3 p-3 pl-8 text-left hover:bg-slate-100/50 dark:hover:bg-slate-700/30"
                              >
                                <StatusIcon
                                  className={`w-4 h-4 shrink-0 ${
                                    r.status === 'passed'
                                      ? 'text-emerald-500'
                                      : r.status === 'failed' || r.status === 'cleanup_failed'
                                      ? 'text-red-500'
                                      : r.status === 'skipped'
                                      ? 'text-slate-400'
                                      : 'text-blue-500 animate-spin'
                                  }`}
                                />
                                <span className="flex-1 text-sm">{r.name}</span>
                                {r.level && r.level !== 'easy' && (
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                                    r.level === 'very_strict' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' :
                                    r.level === 'strict' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300' :
                                    'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                                  }`}>{LEVEL_META[r.level]?.label || r.level}</span>
                                )}
                                {r.proof?.isLocalOnly && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-300 font-semibold">LOCAL ONLY</span>
                                )}
                                {(r.proof?.assertionLevel === 'shallow' || r.proof?.hasWeakAssertion) && (
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${strictMode ? 'bg-amber-300 dark:bg-amber-700 text-amber-900 dark:text-amber-100' : 'bg-amber-200 dark:bg-amber-800/50 text-amber-800 dark:text-amber-300'}`} title={strictMode ? 'Low confidence in strict mode' : 'Shallow assertion'}>
                                    SHALLOW {strictMode && '(low confidence)'}
                                  </span>
                                )}
                                {r.status === 'skipped' && r.proof?.skipReason?.toLowerCase?.().includes('user') && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-200 dark:bg-rose-800/50 text-rose-800 dark:text-rose-300 font-semibold">SKIPPED (no userId)</span>
                                )}
                                {r.duration != null && (
                                  <span className="text-xs text-slate-500">{formatDuration(r.duration)}</span>
                                )}
                                <span
                                  className={`text-xs px-1.5 py-0.5 rounded ${
                                    r.type === 'write' || r.requiresCleanup
                                      ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                                  }`}
                                >
                                  {r.type}
                                </span>
                              </button>
                              {exp && (
                                <div className="px-8 pb-4 space-y-3 text-sm">
                                  <p><strong>Message:</strong> {r.message ?? '-'}</p>
                                  {r.error && (
                                    <p className="text-red-600 dark:text-red-400">{r.error}</p>
                                  )}

                                  {/* Verifies / doesNotVerify summary */}
                                  {(r.proof?.verifies?.length > 0 || r.proof?.doesNotVerify?.length > 0) && (
                                    <div className="rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/70 p-3 text-xs space-y-1">
                                      {r.proof.verifies?.length > 0 && (
                                        <div>
                                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Verifies: </span>
                                          <span className="text-slate-600 dark:text-slate-400">{r.proof.verifies.join(' · ')}</span>
                                        </div>
                                      )}
                                      {r.proof.doesNotVerify?.length > 0 && (
                                        <div>
                                          <span className="font-semibold text-amber-600 dark:text-amber-400">Does NOT verify: </span>
                                          <span className="text-slate-500 dark:text-slate-400">{r.proof.doesNotVerify.join(' · ')}</span>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {r.proof && (
                                    <div className="rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/70 p-3 space-y-1 text-xs font-mono">
                                      <div className="font-semibold text-slate-700 dark:text-slate-300 mb-2">Request proof</div>
                                      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                                        <span className="text-slate-500">Test ID:</span>
                                        <span>{r.proof.testId}</span>
                                        <span className="text-slate-500">Feature:</span>
                                        <span>{r.proof.featureId ?? '-'}</span>
                                        <span className="text-slate-500">Level:</span>
                                        <span>{LEVEL_META[r.proof.level]?.label ?? r.proof.level ?? '-'}</span>
                                        <span className="text-slate-500">Function:</span>
                                        <span>{r.proof.functionUsed}</span>
                                        <span className="text-slate-500">Real Supabase call:</span>
                                        <span className={r.proof.madeRealSupabaseCall ? 'text-emerald-600' : 'text-slate-400'}>{r.proof.madeRealSupabaseCall ? 'Yes' : 'No'}</span>
                                        <span className="text-slate-500">Supabase method:</span>
                                        <span>{r.proof.supabaseMethod ?? '-'}</span>
                                        <span className="text-slate-500">Resource:</span>
                                        <span>{r.proof.resource ?? '-'}</span>
                                        <span className="text-slate-500">Request start:</span>
                                        <span>{r.proof.requestStart ?? '-'}</span>
                                        <span className="text-slate-500">Request end:</span>
                                        <span>{r.proof.requestEnd ?? '-'}</span>
                                        <span className="text-slate-500">Duration (ms):</span>
                                        <span>{r.proof.durationMs ?? '-'}</span>
                                        <span className="text-slate-500">Skipped:</span>
                                        <span>{r.proof.skipped ? 'Yes' : 'No'}</span>
                                        {r.proof.skipped && r.proof.skipReason && (
                                          <>
                                            <span className="text-slate-500">Skip reason:</span>
                                            <span>{r.proof.skipReason}</span>
                                          </>
                                        )}
                                        <span className="text-slate-500">userId present:</span>
                                        <span className={r.proof.userIdPresent ? 'text-emerald-600' : 'text-amber-600'}>{r.proof.userIdPresent ? 'Yes' : 'No'}</span>
                                        <span className="text-slate-500">Cleanup ran:</span>
                                        <span>{r.proof.cleanupRan ? 'Yes' : 'No'}</span>
                                        {r.proof.cleanupRan && r.proof.cleanupResult && (
                                          <>
                                            <span className="text-slate-500">Cleanup result:</span>
                                            <span className={r.proof.cleanupResult.success ? 'text-emerald-600' : 'text-red-600'}>
                                              {r.proof.cleanupResult.success ? 'OK' : r.proof.cleanupResult.error || 'Failed'}
                                            </span>
                                          </>
                                        )}
                                        <span className="text-slate-500">Assertion:</span>
                                        <span className={r.proof.assertionLevel === 'strict_integration' || r.proof.assertionLevel === 'medium' ? 'text-emerald-600' : 'text-amber-600'}>{r.proof.assertionLevel ?? r.proof.assertionStrength}</span>
                                      </div>
                                    </div>
                                  )}

                                  {r.proof?.madeRealSupabaseCall && r.supabaseCalls?.length > 0 && (
                                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-900/20 p-3 space-y-2">
                                      <div className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                                        <Database className="w-3.5 h-3.5" />
                                        Live request proof
                                      </div>
                                      {r.supabaseCalls.map((c, i) => (
                                        <div key={i} className="text-xs font-mono space-y-1 pl-2 border-l-2 border-emerald-300 dark:border-emerald-700">
                                          <div><span className="text-slate-500">Call type:</span> {c.callType}</div>
                                          <div><span className="text-slate-500">Resource:</span> {c.resource}</div>
                                          <div><span className="text-slate-500">Real response:</span> {c.hasRealResponse ? 'Yes' : 'No'}</div>
                                          <div><span className="text-slate-500">Status:</span> <span className={c.responseStatus === 'ok' ? 'text-emerald-600' : 'text-red-600'}>{c.responseStatus}</span></div>
                                          {c.rowCount != null && <div><span className="text-slate-500">Row count:</span> {c.rowCount}</div>}
                                          {c.resultType != null && <div><span className="text-slate-500">Result type:</span> {c.resultType}</div>}
                                          {c.error && (
                                            <div className="text-red-600"><span className="text-slate-500">Error:</span> {c.error.message} {c.error.code ? `(${c.error.code})` : ''}</div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {r.proof?.cleanupRan && (r.proof?.cleanupProof || r.proof?.cleanupCalls?.length > 0) && (
                                    <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/20 p-3 space-y-2">
                                      <div className="font-semibold text-blue-800 dark:text-blue-300">Cleanup proof</div>
                                      {r.proof?.cleanupProof && (
                                        <div className="text-xs font-mono space-y-1">
                                          <div><span className="text-slate-500">Start:</span> {r.proof.cleanupProof.startTime}</div>
                                          <div><span className="text-slate-500">End:</span> {r.proof.cleanupProof.endTime}</div>
                                          <div><span className="text-slate-500">Method:</span> {r.proof.cleanupProof.method}</div>
                                          <div><span className="text-slate-500">Table:</span> {r.proof.cleanupProof.table}</div>
                                          <div><span className="text-slate-500">Status:</span> <span className={r.proof.cleanupProof.status === 'ok' ? 'text-emerald-600' : 'text-red-600'}>{r.proof.cleanupProof.status}</span></div>
                                          <div><span className="text-slate-500">Row count:</span> {r.proof.cleanupProof.rowCount}</div>
                                          <div><span className="text-slate-500">Confirmed removed:</span> {r.proof.cleanupProof.confirmedRemoved ? 'Yes' : 'No'}</div>
                                          {r.proof.cleanupProof.error && <div className="text-red-600">Error: {r.proof.cleanupProof.error.message}</div>}
                                        </div>
                                      )}
                                      {r.proof?.cleanupCalls?.length > 0 && (
                                        <div className="space-y-1">
                                          {r.proof.cleanupCalls.map((c, i) => (
                                            <div key={i} className="text-xs font-mono pl-2 border-l-2 border-blue-300 dark:border-blue-700">
                                              <div>Call type: {c.callType} · Resource: {c.resource} · Status: {c.responseStatus}{c.rowCount != null ? ` · Rows: ${c.rowCount}` : ''}</div>
                                              {c.error && <div className="text-red-600">{c.error.message}</div>}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {r.tablesTouched?.length > 0 && (
                                    <p><strong>Tables:</strong> {r.tablesTouched.join(', ')}</p>
                                  )}
                                  {r.cleanupResult && !r.proof?.cleanupRan && (
                                    <p><strong>Cleanup:</strong> {r.cleanupResult.success ? 'OK' : r.cleanupResult.error}</p>
                                  )}
                                  {r.logs?.length > 0 && (
                                    <details>
                                      <summary className="cursor-pointer">Logs</summary>
                                      <pre className="mt-1 p-2 rounded bg-slate-100 dark:bg-slate-800 text-xs overflow-x-auto max-h-40 overflow-y-auto">
                                        {JSON.stringify(r.logs, null, 2)}
                                      </pre>
                                    </details>
                                  )}
                                  {r.errorStack && (
                                    <details>
                                      <summary className="cursor-pointer">Stack trace</summary>
                                      <pre className="mt-1 p-2 rounded bg-slate-100 dark:bg-slate-800 text-xs overflow-x-auto max-h-40 overflow-y-auto text-red-600 dark:text-red-400">
                                        {r.errorStack}
                                      </pre>
                                    </details>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>

        {/* Section F: Export */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Export Results</h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportJson}
              disabled={results.length === 0}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export JSON
            </button>
            <button
              onClick={handleExportMd}
              disabled={results.length === 0}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export Markdown
            </button>
            <button
              onClick={handleCopyFailed}
              disabled={results.filter((r) => r.status === 'failed').length === 0}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <Copy className="w-4 h-4" />
              Copy failed tests
            </button>
            <button
              onClick={handleCopyAll}
              disabled={results.length === 0}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <Copy className="w-4 h-4" />
              {copyStatus || 'Copy all'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
