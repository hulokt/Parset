// Chart.js data builders and editorial color tokens for analytics views.
import { MATH_DOMAINS, READING_WRITING_DOMAINS } from '../../lib/constants/satDomains';

export const EDITORIAL_INK = 'rgba(17, 17, 17, 1)';
export const EDITORIAL_ACCENT = 'rgba(180, 95, 42, 1)';
export const EDITORIAL_PAPER = 'rgba(255, 255, 255, 1)';
export const PERF = { strong: '#3F5A2A', build: '#B45F2A', weak: '#8C2E1E' };

export const accuracyBarColor = (pct) => {
  if (pct >= 80) return PERF.strong;
  if (pct >= 60) return PERF.build;
  return PERF.weak;
};

export const accuracyBarFill = (pct) => {
  if (pct >= 80) return 'rgba(63, 90, 42, 0.9)';
  if (pct >= 60) return 'rgba(180, 95, 42, 0.85)';
  return 'rgba(140, 46, 30, 0.82)';
};

export function performanceStatusLabel(pct) {
  if (pct >= 80) return 'Strong';
  if (pct >= 60) return 'Building';
  return 'Priority';
}

const chartUiFont = '"Inter", "Noto Sans", system-ui, sans-serif';
const chartMuted = '#6C6A60';
const chartGrid = 'rgba(11, 11, 10, 0.07)';

const colorPalette = [
  { bg: 'rgba(60, 58, 52, 0.35)', border: 'rgba(11, 11, 10, 0.45)', hover: 'rgba(60, 58, 52, 0.5)' },
  { bg: 'rgba(60, 58, 52, 0.3)', border: 'rgba(11, 11, 10, 0.4)', hover: 'rgba(60, 58, 52, 0.45)' },
  { bg: 'rgba(60, 58, 52, 0.25)', border: 'rgba(11, 11, 10, 0.35)', hover: 'rgba(60, 58, 52, 0.4)' },
  { bg: 'rgba(60, 58, 52, 0.2)', border: 'rgba(11, 11, 10, 0.3)', hover: 'rgba(60, 58, 52, 0.35)' },
  { bg: 'rgba(60, 58, 52, 0.35)', border: 'rgba(11, 11, 10, 0.45)', hover: 'rgba(60, 58, 52, 0.5)' },
  { bg: 'rgba(60, 58, 52, 0.3)', border: 'rgba(11, 11, 10, 0.4)', hover: 'rgba(60, 58, 52, 0.45)' },
  { bg: 'rgba(60, 58, 52, 0.25)', border: 'rgba(11, 11, 10, 0.35)', hover: 'rgba(60, 58, 52, 0.4)' },
  { bg: 'rgba(60, 58, 52, 0.2)', border: 'rgba(11, 11, 10, 0.3)', hover: 'rgba(60, 58, 52, 0.35)' },
];

export function buildSectionAccuracyChartData(sectionStats) {
  const labels = Object.keys(sectionStats || {});
  const values = Object.values(sectionStats || {});
  const data = values.map((stat) =>
    stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0,
  );
  return {
    labels,
    datasets: [
      {
        label: 'Accuracy %',
        data,
        backgroundColor: data.map(accuracyBarFill),
        borderColor: data.map(accuracyBarColor),
        borderWidth: 1,
        borderRadius: 0,
        borderSkipped: false,
      },
    ],
  };
}

export function buildQuizProgressLineData(recentQuizzes) {
  const list = Array.isArray(recentQuizzes) ? recentQuizzes : [];
  return {
    labels: list.map((quiz) => `Quiz ${quiz.quiz}`),
    datasets: [
      {
        label: 'Score %',
        data: list.map((quiz) => quiz.score),
        borderColor: EDITORIAL_ACCENT,
        backgroundColor: 'rgba(180, 95, 42, 0.12)',
        tension: 0.35,
        fill: true,
        pointBackgroundColor: EDITORIAL_ACCENT,
        pointBorderColor: EDITORIAL_PAPER,
        pointBorderWidth: 2,
        pointRadius: 4,
        borderWidth: 2,
      },
    ],
  };
}

export function buildDifficultyDoughnutData(difficultyStats) {
  const stats = difficultyStats || {};
  const totalQuestions = Object.values(stats).reduce((sum, stat) => sum + (stat.total || 0), 0);
  return {
    labels: Object.keys(stats),
    datasets: [
      {
        data: Object.values(stats).map((stat) =>
          totalQuestions > 0 ? Math.round(((stat.total || 0) / totalQuestions) * 100) : 0,
        ),
        backgroundColor: [
          'rgba(63, 90, 42, 0.88)',
          'rgba(180, 95, 42, 0.84)',
          'rgba(140, 46, 30, 0.8)',
        ],
        borderColor: [PERF.strong, PERF.build, PERF.weak],
        borderWidth: 2,
      },
    ],
  };
}

export function buildDomainOccurrenceChartData(statsMap) {
  const mathDomainSet = new Set(Object.values(MATH_DOMAINS));
  const rwDomainSet = new Set(Object.values(READING_WRITING_DOMAINS));
  const entries = Object.entries(statsMap || {})
    .filter(([, s]) => (s.attempted || 0) > 0)
    .sort((a, b) => (b[1].attempted || 0) - (a[1].attempted || 0))
    .slice(0, 8);
  void mathDomainSet;
  void rwDomainSet;
  const labels = entries.map(([k]) => k);
  const dataArr = entries.map(([, v]) => v);
  return {
    labels,
    datasets: [
      {
        label: 'Attempted',
        data: dataArr.map((s) => s.attempted || 0),
        backgroundColor: dataArr.map((_, index) => colorPalette[index % colorPalette.length].bg),
        borderColor: EDITORIAL_INK,
        borderWidth: 1,
        borderRadius: 0,
        borderSkipped: false,
      },
      {
        label: 'Correct',
        data: dataArr.map((s) => s.correct || 0),
        backgroundColor: 'rgba(63, 90, 42, 0.55)',
        borderColor: PERF.strong,
        borderWidth: 1,
        borderRadius: 0,
        borderSkipped: false,
      },
    ],
  };
}

/** Top N question types by attempt count (matches dashboard charts). */
export function buildQuestionTypeAttemptsBarData(questionTypeStats, limit = 5) {
  const entries = Object.entries(questionTypeStats || {})
    .filter(([, s]) => (s.attempted || 0) >= 1)
    .sort((a, b) => (b[1].attempted || 0) - (a[1].attempted || 0))
    .slice(0, limit);
  const labels = entries.map(([k]) => k);
  const attempted = entries.map(([, v]) => v.attempted || 0);
  const correct = entries.map(([, v]) => v.correct || 0);
  return {
    labels,
    datasets: [
      {
        label: 'Attempted',
        data: attempted,
        backgroundColor: labels.map(() => 'rgba(60, 58, 52, 0.28)'),
        borderColor: EDITORIAL_INK,
        borderWidth: 1,
      },
      {
        label: 'Correct',
        data: correct,
        backgroundColor: 'rgba(63, 90, 42, 0.55)',
        borderColor: PERF.strong,
        borderWidth: 1,
      },
    ],
  };
}

export function baseAnimationOptions(reportMode) {
  return reportMode
    ? { duration: 0 }
    : {
        duration: 2000,
        easing: 'easeInOutQuart',
      };
}

export function buildChartOptions(reportMode, type) {
  const animation = baseAnimationOptions(reportMode);
  const common = {
    responsive: !reportMode,
    maintainAspectRatio: false,
    animation,
    interaction: {
      intersect: false,
      mode: 'index',
    },
    plugins: {
      legend: {
        position: 'top',
        align: 'start',
        labels: {
          color: chartMuted,
          font: { size: 11, family: chartUiFont, weight: '500' },
          padding: 12,
          usePointStyle: true,
          pointStyle: 'rect',
          boxWidth: 10,
          boxHeight: 10,
        },
      },
      tooltip: {
        enabled: !reportMode,
      },
    },
  };

  if (type === 'percentY') {
    return {
      ...common,
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          grid: { color: chartGrid, lineWidth: 1, drawBorder: false },
          ticks: {
            color: chartMuted,
            font: { size: 10, family: chartUiFont },
            padding: 8,
            callback: (value) => `${value}%`,
          },
          border: { display: false },
        },
        x: {
          grid: { display: false, drawBorder: false },
          ticks: {
            color: chartMuted,
            font: { size: 10, family: chartUiFont },
            maxRotation: reportMode ? 0 : 45,
            minRotation: 0,
          },
          border: { display: false },
        },
      },
    };
  }

  if (type === 'countY') {
    return {
      ...common,
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: chartGrid, lineWidth: 1, drawBorder: false },
          ticks: {
            color: chartMuted,
            font: { size: 10, family: chartUiFont },
            padding: 8,
          },
          border: { display: false },
        },
        x: {
          grid: { display: false, drawBorder: false },
          ticks: {
            color: chartMuted,
            font: { size: 10, family: chartUiFont },
            maxRotation: reportMode ? 0 : 45,
            minRotation: 0,
            callback: function (value) {
              const label = this.getLabelForValue(value);
              const maxLen = reportMode ? 14 : 18;
              if (label && label.length > maxLen) return `${label.substring(0, maxLen - 1)}…`;
              return label;
            },
          },
          border: { display: false },
        },
      },
    };
  }

  if (type === 'doughnut') {
    return {
      responsive: !reportMode,
      maintainAspectRatio: false,
      animation: reportMode
        ? { animateRotate: false, animateScale: false, duration: 0 }
        : { animateRotate: true, animateScale: true, duration: 2000, easing: 'easeInOutQuart' },
      plugins: {
        legend: {
          position: 'bottom',
          align: 'center',
          labels: {
            color: chartMuted,
            font: { size: 10, family: chartUiFont, weight: '500' },
            padding: 10,
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            boxHeight: 8,
          },
        },
        tooltip: { enabled: !reportMode },
      },
      cutout: '62%',
      elements: {
        arc: {
          borderWidth: 2,
          borderColor: '#FFFFFF',
        },
      },
    };
  }

  return common;
}
