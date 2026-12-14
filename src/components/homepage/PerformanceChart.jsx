import React, { useEffect, useRef } from "react";
import { score, subjects } from "./performanceSample";
const labels = subjects[0].answers.map((_, index) => String(index + 1));

export default function PerformanceChart() {
  const canvas = useRef(null);

  useEffect(() => {
    const target = canvas.current;
    let chart;
    let disposed = false;
    let startFrame = 0;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");

    const create = async () => {
      if (!target.getContext("2d")) return;
      const { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } = await import("chart.js");
      if (disposed) return;
      Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
      const family = '"Geist Variable", system-ui, sans-serif';
      chart = new Chart(target, {
        type: "bar",
        data: {
          labels,
          datasets: subjects.map((subject) => ({
            label: subject.name,
            data: subject.answers.map(motion.matches ? () => 0 : score),
            backgroundColor: subject.color,
            hoverBackgroundColor: subject.hoverColor,
            borderRadius: { topLeft: 3, topRight: 3 },
            borderSkipped: "bottom",
            categoryPercentage: 0.82,
            barPercentage: 0.85,
            maxBarThickness: 36,
          })),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: "index", intersect: false },
          layout: { padding: { top: 4, right: 5 } },
          scales: {
            x: {
              grid: { display: false },
              border: { color: "#dae0ea" },
              ticks: { font: { size: 12, family }, color: "#5c6679", padding: 8, maxRotation: 0 },
              title: { display: true, text: "Practice session", font: { family, size: 12 }, color: "#53617a", padding: 5 },
            },
            y: {
              min: 0, max: 100,
              grid: { color: "#e9edf3", drawTicks: false },
              border: { display: false },
              ticks: { stepSize: 25, padding: 8, color: "#5c6679", font: { size: 12, family }, callback: (value) => value + "%" },
            },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              displayColors: true,
              backgroundColor: "#202b46",
              borderColor: "#343f5b",
              borderWidth: 1,
              titleFont: { family, size: 13, weight: "600" },
              bodyFont: { family, size: 12 },
              titleColor: "#fff",
              bodyColor: "#eef2fc",
              padding: 10,
              boxWidth: 7,
              boxHeight: 7,
              boxPadding: 4,
              bodySpacing: 6,
              usePointStyle: true,
              callbacks: {
                title: ([point]) => "Session " + point.label,
                label: ({ dataset, dataIndex, datasetIndex, parsed }) => {
                  const [correct, attempted] = subjects[datasetIndex].answers[dataIndex];
                  return dataset.label + "  " + parsed.y + "% (" + correct + "/" + attempted + ")";
                },
              },
            },
          },
        },
      });
      if (motion.matches) {
        startFrame = requestAnimationFrame(() => {
          chart.data.datasets.forEach((dataset, index) => { dataset.data = subjects[index].answers.map(score); });
          chart.options.animation = motion.matches ? {
            duration: 580,
            easing: "easeOutCubic",
            delay: ({ type, mode, dataIndex, datasetIndex }) =>
              type === "data" && mode === "default" ? dataIndex * 32 + datasetIndex * 22 : 0,
          } : false;
          chart.update();
        });
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || entry.intersectionRatio < 0.36) return;
      observer.disconnect();
      create().catch(() => { if (!disposed) target.hidden = true; });
    }, { threshold: 0.36 });
    observer.observe(target);
    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(startFrame);
      chart?.destroy();
    };
  }, []);

  return (
    <section className="v7-chart" aria-labelledby="v7-chart-title">
      <header className="v7-chart-header">
        <h3 id="v7-chart-title">Accuracy by session</h3>
        <span>Illustrative data</span>
      </header>
      <dl className="v7-chart-summary">
        {subjects.map((subject) => <div key={subject.name} style={{ "--series": subject.color }}>
          <dt><i aria-hidden="true" />{subject.name}</dt>
          <dd>{score(subject.total)}% <span>overall</span></dd>
        </div>)}
      </dl>
      <div className="v7-chart-plot"><canvas ref={canvas} aria-hidden="true" /></div>
      <div className="v5-sr">
        <table>
          <caption>Correct answers, attempts and accuracy by sample practice session</caption>
          <thead><tr><th scope="col">Session</th>{subjects.map(({ name }) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{labels.map((session, index) => <tr key={session}>
            <th scope="row">{session}</th>
            {subjects.map(({ name, answers }) => <td key={name}>{score(answers[index])}% ({answers[index].join("/")})</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}
