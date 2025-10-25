'use client';

import { FormEvent, useMemo, useState } from "react";
import styles from "./page.module.css";
import {
  buildPublishingCalendar,
  createVideoPlan,
  deriveMetrics,
  getStageTasks,
  ProductionStage,
  rollStageBackward,
  rollStageForward,
  seedPlans,
  stageOrder,
  VideoPlan,
} from "@/lib/automation";
import { usePersistentState } from "@/hooks/usePersistentState";

const formatDate = (input: string) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(input));

const today = () => new Date().toISOString().split("T")[0];

const defaultForm = {
  topic: "",
  primaryKeyword: "",
  supportingKeywords: "",
  targetAudience: "YouTube Creators",
  publishDate: today(),
};

type VideoForm = typeof defaultForm;

const owners = [
  "Alex (Host)",
  "Jordan (Producer)",
  "Taylor (Editor)",
  "Morgan (Copywriter)",
  "Sydney (Automation)",
];

const stageLabels: Record<ProductionStage, string> = {
  Ideas: "Ideation",
  Scripting: "Scripting",
  Recording: "Recording",
  Editing: "Editing",
  Scheduled: "Scheduled",
  Published: "Published",
};

export default function Home() {
  const [plans, setPlans] = usePersistentState<VideoPlan[]>(
    "automation/plans",
    () => seedPlans(),
  );
  const [form, setForm] = useState<VideoForm>(defaultForm);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) ?? plans[0] ?? null,
    [plans, selectedPlanId],
  );

  const metrics = useMemo(() => deriveMetrics(plans), [plans]);
  const calendar = useMemo(() => buildPublishingCalendar(plans), [plans]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.topic || !form.primaryKeyword) {
      return;
    }

    const supportingKeywords = form.supportingKeywords
      .split(",")
      .map((keyword) => keyword.trim())
      .filter(Boolean);

    const newPlan = {
      ...createVideoPlan({
        topic: form.topic,
        primaryKeyword: form.primaryKeyword,
        supportingKeywords,
        targetAudience: form.targetAudience,
        publishDate: form.publishDate,
      }),
      owner: owners[Math.floor(Math.random() * owners.length)],
    };

    setPlans((prev) => [newPlan, ...prev]);
    setForm(defaultForm);
    setSelectedPlanId(newPlan.id);
  };

  const updatePlan = (id: string, update: (plan: VideoPlan) => VideoPlan) => {
    setPlans((prev) =>
      prev.map((plan) => (plan.id === id ? update(plan) : plan)),
    );
  };

  const handleToggleTask = (planId: string, taskId: string) => {
    updatePlan(planId, (plan) => ({
      ...plan,
      tasks: plan.tasks.map((task) =>
        task.id === taskId ? { ...task, done: !task.done } : task,
      ),
    }));
  };

  const handleStageChange = (planId: string, stage: ProductionStage) => {
    updatePlan(planId, (plan) => ({
      ...plan,
      stage,
      tasks: getStageTasks(stage),
    }));
  };

  const handleOwnerChange = (planId: string, owner: string) => {
    updatePlan(planId, (plan) => ({ ...plan, owner }));
  };

  const handleDelete = (planId: string) => {
    setPlans((prev) => prev.filter((plan) => plan.id !== planId));
    if (selectedPlanId === planId) {
      setSelectedPlanId(null);
    }
  };

  const handleDuplicate = (planId: string) => {
    const target = plans.find((plan) => plan.id === planId);
    if (!target) return;
    const clone = {
      ...createVideoPlan({
        topic: target.topic,
        primaryKeyword: target.primaryKeyword,
        supportingKeywords: target.supportingKeywords,
        targetAudience: target.targetAudience,
        publishDate: target.publishDate,
      }),
      owner: target.owner,
    };
    setPlans((prev) => [clone, ...prev]);
    setSelectedPlanId(clone.id);
  };

  const handleAdvance = (planId: string) => {
    updatePlan(planId, (plan) => rollStageForward(plan));
  };

  const handleRewind = (planId: string) => {
    updatePlan(planId, (plan) => rollStageBackward(plan));
  };

  const handleExport = () => {
    const payload = JSON.stringify(plans, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `youtube-automation-${new Date()
      .toISOString()
      .split("T")[0]}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const stageColors: Record<ProductionStage, string> = {
    Ideas: styles.stageIdeas,
    Scripting: styles.stageScripting,
    Recording: styles.stageRecording,
    Editing: styles.stageEditing,
    Scheduled: styles.stageScheduled,
    Published: styles.stagePublished,
  };

  const grouped = useMemo(() => {
    const record: Record<ProductionStage, VideoPlan[]> = {
      Ideas: [],
      Scripting: [],
      Recording: [],
      Editing: [],
      Scheduled: [],
      Published: [],
    };
    plans.forEach((plan) => {
      record[plan.stage].push(plan);
    });
    return record;
  }, [plans]);

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <h1 className={styles.brand}>Channel Automation HQ</h1>
        <p className={styles.tagline}>
          Automate your YouTube production pipeline, from idea to publish-ready
          video.
        </p>
        <form className={styles.form} onSubmit={handleSubmit}>
          <h2>New video brief</h2>
          <label>
            Topic
            <input
              value={form.topic}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, topic: event.target.value }))
              }
              placeholder="Ex: Monetize your first 1K subs"
              required
            />
          </label>
          <label>
            Primary keyword
            <input
              value={form.primaryKeyword}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  primaryKeyword: event.target.value,
                }))
              }
              placeholder="Ex: YouTube automation"
              required
            />
          </label>
          <label>
            Supporting keywords
            <input
              value={form.supportingKeywords}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  supportingKeywords: event.target.value,
                }))
              }
              placeholder="Comma separated keywords"
            />
          </label>
          <label>
            Target audience
            <input
              value={form.targetAudience}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  targetAudience: event.target.value,
                }))
              }
              placeholder="Ex: Creator entrepreneurs"
            />
          </label>
          <label>
            Target publish date
            <input
              type="date"
              value={form.publishDate}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  publishDate: event.target.value,
                }))
              }
            />
          </label>
          <button type="submit">Generate automation</button>
        </form>
        <div className={styles.sidebarActions}>
          <button type="button" onClick={handleExport}>
            Export pipeline JSON
          </button>
          <div className={styles.sidebarHint}>
            Need to reset? Clear your browser local storage for a clean slate.
          </div>
        </div>
      </aside>

      <main className={styles.content}>
        <section className={styles.metrics}>
          <div>
            <span className={styles.metricLabel}>Published in last 30 days</span>
            <strong>{metrics.publishingPace}</strong>
          </div>
          <div>
            <span className={styles.metricLabel}>Scheduled videos</span>
            <strong>{metrics.scheduled}</strong>
          </div>
          <div>
            <span className={styles.metricLabel}>Total pipeline load</span>
            <strong>{metrics.pipelineLoad}</strong>
          </div>
          <div>
            <span className={styles.metricLabel}>All-time published</span>
            <strong>{metrics.published}</strong>
          </div>
        </section>

        <section className={styles.pipeline}>
          {stageOrder.map((stage) => (
            <div key={stage} className={styles.column}>
              <div className={styles.columnHeader}>
                <span>{stageLabels[stage]}</span>
                <span className={styles.columnCount}>
                  {grouped[stage].length}
                </span>
              </div>
              <div className={styles.columnBody}>
                {grouped[stage].map((plan) => (
                  <article
                    key={plan.id}
                    className={`${styles.card} ${
                      selectedPlan?.id === plan.id ? styles.cardActive : ""
                    }`}
                    onClick={() => setSelectedPlanId(plan.id)}
                  >
                    <header>
                      <div>
                        <h3>{plan.automation.optimizedTitle}</h3>
                        <p>{plan.topic}</p>
                      </div>
                      <span className={`${styles.stage} ${stageColors[stage]}`}>
                        {stageLabels[stage]}
                      </span>
                    </header>
                    <dl className={styles.cardMeta}>
                      <div>
                        <dt>Owner</dt>
                        <dd>
                          <select
                            value={plan.owner}
                            onChange={(event) =>
                              handleOwnerChange(plan.id, event.target.value)
                            }
                          >
                            {owners.map((owner) => (
                              <option key={owner} value={owner}>
                                {owner}
                              </option>
                            ))}
                          </select>
                        </dd>
                      </div>
                      <div>
                        <dt>Publish</dt>
                        <dd>{formatDate(plan.publishDate)}</dd>
                      </div>
                    </dl>
                    <div className={styles.cardTasks}>
                      {plan.tasks.map((task) => (
                        <label key={task.id}>
                          <input
                            type="checkbox"
                            checked={task.done}
                            onChange={() => handleToggleTask(plan.id, task.id)}
                          />
                          <span>{task.label}</span>
                        </label>
                      ))}
                    </div>
                    <footer className={styles.cardActions}>
                      <div className={styles.cardButtons}>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleRewind(plan.id);
                          }}
                          disabled={stage === "Ideas"}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleAdvance(plan.id);
                          }}
                          disabled={stage === "Published"}
                        >
                          →
                        </button>
                      </div>
                      <div className={styles.cardButtons}>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleDuplicate(plan.id);
                          }}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleDelete(plan.id);
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </footer>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </section>

        {selectedPlan && (
          <section className={styles.automation}>
            <div className={styles.automationHeader}>
              <div>
                <h2>{selectedPlan.automation.optimizedTitle}</h2>
                <p>{selectedPlan.topic}</p>
              </div>
              <div className={styles.stageSelect}>
                <label>
                  Stage
                  <select
                    value={selectedPlan.stage}
                    onChange={(event) =>
                      handleStageChange(
                        selectedPlan.id,
                        event.target.value as ProductionStage,
                      )
                    }
                  >
                    {stageOrder.map((stage) => (
                      <option key={stage} value={stage}>
                        {stageLabels[stage]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className={styles.automationGrid}>
              <div className={styles.automationPanel}>
                <h3>Hook</h3>
                <p>{selectedPlan.automation.hook}</p>
                <h3>Video description</h3>
                <pre>{selectedPlan.automation.description}</pre>
              </div>

              <div className={styles.automationPanel}>
                <h3>Script outline</h3>
                <ul>
                  {selectedPlan.automation.scriptOutline.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
                <h3>Hashtags</h3>
                <div className={styles.hashtags}>
                  {selectedPlan.automation.hashtags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
              </div>

              <div className={styles.automationPanel}>
                <h3>Thumbnail concept</h3>
                <p>{selectedPlan.automation.thumbnailConcept}</p>
                <h3>Automation insights</h3>
                <ul>
                  <li>
                    Keyword focus: <strong>{selectedPlan.primaryKeyword}</strong>
                  </li>
                  <li>
                    Supporting keywords: {selectedPlan.supportingKeywords.join(", ")}
                  </li>
                  <li>
                    Target audience: {selectedPlan.targetAudience}
                  </li>
                  <li>
                    Publish date: {formatDate(selectedPlan.publishDate)}
                  </li>
                </ul>
              </div>
            </div>
          </section>
        )}

        <section className={styles.calendar}>
          <header>
            <h2>Publishing calendar</h2>
            <p>
              Automatically generated roadmap for upcoming releases. Dates update
              as you move videos through the pipeline.
            </p>
          </header>
          <div className={styles.calendarList}>
            {calendar.length === 0 && (
              <div className={styles.calendarEmpty}>
                No upcoming videos scheduled. Generate a brief to fill the
                pipeline.
              </div>
            )}
            {calendar.map((entry) => (
              <div key={entry.id} className={styles.calendarItem}>
                <div>
                  <strong>{formatDate(entry.publishDate)}</strong>
                  <span>{entry.title}</span>
                </div>
                <span className={`${styles.stage} ${stageColors[entry.stage]}`}>
                  {stageLabels[entry.stage]}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

