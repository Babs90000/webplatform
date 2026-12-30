"use client";

import React, { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./OnboardingWizard.module.css";
import { OnboardingShell } from "../OnboardingShell";
import { Button } from "@/shared/components/Button";
import { Input } from "@/shared/components/Input";
import { LoadingProgress } from "@/shared/components/LoadingProgress";
import { Icon } from "@/shared/components/Icon";
import {
  isQuestionAnswerValid,
  isOtherSelected,
  otherFieldKey,
  resolveAnswersForSubmit,
  withOtherOption,
} from "../../lib/questionOther";
import { toast } from "@/store/toast";
import { ApiError, errorMessage } from "@/lib/api";
import { AI_ASSISTANT_NAME } from "@/lib/branding";
import {
  useStartOnboarding,
  useSubmitBaseAnswers,
  useSubmitDynamicAnswers,
  useGenerateSite,
} from "../../hooks/useOnboarding";
import { onboardingApi, type OnboardingQuestion } from "../../services/onboardingApi";
import { isStudioEnabled } from "@/lib/features";
import {
  getProjectStudioGeneratePath,
  getProjectStudioPath,
} from "@/lib/projectRoutes";
import { DesignVariantsPicker } from "../DesignVariantsPicker";
import { SiteImportPanel } from "../SiteImportPanel";
import { buildQuestionSteps } from "../../lib/questionSteps";
import { clearProgress, readProgress, saveProgress } from "../../lib/savedProgress";
import { rememberStyle } from "@/features/codegen/lib/chosenStyle";

const WELCOME_STEPS = [
  { num: "1", title: "Votre activité", desc: "Quelques questions, ou l'adresse de votre site actuel : on reprend logo, photos, coordonnées et avis." },
  { num: "2", title: "Vos préférences", desc: `${AI_ASSISTANT_NAME} pose des questions adaptées à votre métier.` },
  { num: "3", title: "Votre site", desc: "Il s'écrit en quelques minutes. Vous le retouchez ensuite et le publiez." },
] as const;

export const OnboardingWizard: React.FC = () => {
  const router = useRouter();
  /** Questionnaire retrouvé dans l'onglet après un rechargement. */
  const [saved] = useState(readProgress);
  /** Montre d'où viennent les réponses déjà remplies, jusqu'à la première action. */
  const [resumed, setResumed] = useState(saved !== null);

  const [phase, setPhase] = useState<
    "welcome" | "base" | "thinking" | "dynamic" | "variants" | "generating"
  >(saved?.phase ?? "welcome");
  const [sessionId, setSessionId] = useState<string>(saved?.sessionId ?? "");
  const [projectId, setProjectId] = useState<string>(saved?.projectId ?? "");
  const [baseQuestions, setBaseQuestions] = useState<OnboardingQuestion[]>(
    saved?.baseQuestions ?? [],
  );
  const [dynamicQuestions, setDynamicQuestions] = useState<OnboardingQuestion[]>(
    saved?.dynamicQuestions ?? [],
  );
  const [selectedStyle, setSelectedStyle] = useState<string | null>(
    saved?.selectedStyle ?? null,
  );
  const [currentStep, setCurrentStep] = useState<number>(saved?.currentStep ?? 0);
  const [answers, setAnswers] = useState<Record<string, unknown>>(saved?.answers ?? {});
  const [fakeStatusIndex, setFakeStatusIndex] = useState<number>(0);
  const [startError, setStartError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState<Set<string>>(new Set(saved?.prefilled));

  const startOnboarding = useStartOnboarding();
  const submitBase = useSubmitBaseAnswers();
  const submitDynamic = useSubmitDynamicAnswers();
  const generateSite = useGenerateSite();

  /** Le projet a été supprimé ou archivé entre-temps : on repart de l'accueil. */
  const leaveClosedSession = (message: string) => {
    clearProgress();
    setResumed(false);
    setStepError(null);
    setStartError(message);
    setPhase("welcome");
  };

  const savedSessionId = saved?.sessionId;
  useEffect(() => {
    if (!savedSessionId) return;
    let left = false;
    onboardingApi.getSession(savedSessionId).catch((err: unknown) => {
      // Une coupure n'efface rien : seul un projet fermé ramène à l'accueil.
      if (left || !(err instanceof ApiError) || err.status !== 404) return;
      leaveClosedSession("Le projet de ce questionnaire n'est plus ouvert. Vous pouvez en commencer un autre.");
    });
    return () => {
      left = true;
    };
  }, [savedSessionId]);

  useEffect(() => {
    if (phase !== "base" && phase !== "dynamic" && phase !== "variants") return;
    saveProgress({
      phase,
      sessionId,
      projectId,
      baseQuestions,
      dynamicQuestions,
      answers,
      prefilled: [...prefilled],
      currentStep,
      selectedStyle,
    });
  }, [
    phase,
    sessionId,
    projectId,
    baseQuestions,
    dynamicQuestions,
    answers,
    prefilled,
    currentStep,
    selectedStyle,
  ]);

  const statusMessages = isStudioEnabled()
    ? [
        "Enregistrement de vos réponses...",
        "Analyse de vos objectifs...",
        "Choix des pages...",
        "Organisation du site...",
        "Préparation de votre espace...",
        "Choix des couleurs et des polices...",
        "Préparation des pages...",
        "Redirection vers votre espace de travail...",
      ]
    : [
        "Analyse de vos réponses et du brief...",
        "Planification des pages optimales...",
        "Création de la structure et du menu...",
        "Génération du bloc de navigation principal...",
        "Conception du Hero banner principal avec l'IA...",
        "Ajout des sections services et témoignages...",
        "Ajustement du design et des harmonies de couleurs...",
        "Finalisation de votre espace de travail...",
      ];

  const generationSteps = isStudioEnabled()
    ? [
        "Analyse de vos réponses",
        "Pages, couleurs et polices",
        "Écriture du site",
        "Ouverture de votre espace",
      ]
    : [
        "Analyse de vos réponses et objectifs",
        "Création de l'architecture du site",
        "Rédaction du contenu percutant",
        "Application du design premium",
      ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (phase === "generating") {
      const lastIndex = statusMessages.length - 1;
      interval = setInterval(() => {
        setFakeStatusIndex((prev) => Math.min(prev + 1, lastIndex));
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [phase, statusMessages.length]);

  const handleStart = async () => {
    setStartError(null);
    try {
      const res = await startOnboarding.mutateAsync(undefined);
      setSessionId(res.session_id);
      setProjectId(res.project_id);
      setBaseQuestions(res.questions);
      const previous = res.answers ?? {};
      setAnswers(previous);
      setResumed(Object.keys(previous).length > 0);
      setDynamicQuestions([]);
      setSelectedStyle(null);
      setPrefilled(new Set());
      setCurrentStep(0);
      setPhase("base");
    } catch (err) {
      setStartError(errorMessage(err, "Impossible de démarrer l'assistant. Réessayez."));
    }
  };

  const handleRestart = () => {
    setAnswers({});
    setPrefilled(new Set());
    setDynamicQuestions([]);
    setSelectedStyle(null);
    setCurrentStep(0);
    setStepError(null);
    setResumed(false);
    setPhase("base");
  };

  const sitesLimitReached =
    startOnboarding.error instanceof ApiError &&
    startOnboarding.error.code === "sites_limit_reached";

  const handleSkipToHermes = async () => {
    setStartError(null);
    try {
      const res = await startOnboarding.mutateAsync(undefined);
      if (isStudioEnabled()) {
        toast.success(`Projet prêt — décrivez votre site à ${AI_ASSISTANT_NAME}`);
        router.push(getProjectStudioPath(res.project_id));
        return;
      }
      const { pagesApi } = await import("@/features/pages/services/pagesApi");
      await pagesApi.create(res.project_id, {
        title: "Accueil",
        slug: "accueil",
        order_index: 0,
      });
      toast.success(`Projet prêt — décrivez votre site à ${AI_ASSISTANT_NAME}`);
      router.push(`/projects/${res.project_id}/editor?hermes=1`);
    } catch (err) {
      setStartError(errorMessage(err, "Impossible de créer le projet. Réessayez."));
    }
  };

  const currentQuestionsList = phase === "base" ? baseQuestions : dynamicQuestions;
  // Questions d'un même groupe (coordonnées, identité visuelle) sur un seul écran
  const steps = buildQuestionSteps(currentQuestionsList);
  const baseStepCount = buildQuestionSteps(baseQuestions).length;
  const step = steps[currentStep];
  const stepQuestions = (step?.questions ?? []).map(withOtherOption);

  const isCurrentStepValid = (): boolean =>
    stepQuestions.length > 0 &&
    stepQuestions.every((q) => isQuestionAnswerValid(q, answers));

  const setAnswer = (questionId: string, val: unknown) => {
    setAnswers((prev) => ({ ...prev, [questionId]: val }));
    // Modifié à la main : ce n'est plus une donnée « reprise du site »
    setPrefilled((prev) => {
      if (!prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.delete(questionId);
      return next;
    });
  };

  const renderOtherInput = (question: OnboardingQuestion) => {
    if (!isOtherSelected(question, answers)) {
      return null;
    }
    return (
      <Input
        type="text"
        value={String(answers[otherFieldKey(question.id)] ?? "")}
        onChange={(e) =>
          setAnswers((prev) => ({
            ...prev,
            [otherFieldKey(question.id)]: e.target.value,
          }))
        }
        placeholder="Précisez votre réponse…"
      />
    );
  };

  const prefilledBadge = (questionId: string) =>
    prefilled.has(questionId) ? (
      <span className={styles.prefilledBadge}>Repris de votre site</span>
    ) : null;

  const handleNext = async () => {
    setStepError(null);
    setResumed(false);
    if (!isCurrentStepValid()) {
      toast.error("Veuillez répondre à cette question obligatoire.");
      return;
    }

    if (currentStep < steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
      return;
    }

    if (phase === "base") {
      try {
        setPhase("thinking");
        const resolvedBase = resolveAnswersForSubmit(
          answers,
          baseQuestions.map(withOtherOption),
        );
        const res = await submitBase.mutateAsync({ sessionId, answers: resolvedBase });

        if (res.dynamic_questions && res.dynamic_questions.length > 0) {
          setDynamicQuestions(res.dynamic_questions);
          setCurrentStep(0);
          setPhase("dynamic");
        } else {
          setPhase("variants");
        }
      } catch (err) {
        const message = errorMessage(err, "Impossible d'enregistrer vos réponses. Réessayez.");
        if (err instanceof ApiError && err.status === 404) {
          leaveClosedSession(message);
          return;
        }
        setPhase("base");
        setStepError(message);
      }
    } else if (phase === "dynamic") {
      setPhase("variants");
    }
  };

  const handleFinalize = async (allAnswers: Record<string, unknown>) => {
    try {
      setPhase("generating");
      if (selectedStyle) {
        rememberStyle(projectId, selectedStyle);
        allAnswers = {
          ...allAnswers,
          style_vibe: [selectedStyle],
        };
      }
      const dynamicPayload: Record<string, unknown> = {};
      const resolved = resolveAnswersForSubmit(
        allAnswers,
        dynamicQuestions.map(withOtherOption),
      );

      dynamicQuestions.forEach((q) => {
        if (resolved[q.id] !== undefined) {
          dynamicPayload[q.id] = resolved[q.id];
        }
      });

      await submitDynamic.mutateAsync({ sessionId, answers: dynamicPayload });
      clearProgress();

      if (isStudioEnabled()) {
        toast.success(`Réponses enregistrées — ${AI_ASSISTANT_NAME} écrit votre site`);
        router.push(getProjectStudioGeneratePath(projectId));
        return;
      }

      const result = await generateSite.mutateAsync({ sessionId, projectId });
      const blocksCreated = result.blocks_created ?? 0;
      if (blocksCreated > 0) {
        toast.success("Site internet généré avec succès !");
        router.push(`/projects/${projectId}/editor`);
      } else {
        toast.success(`Pages créées — terminez votre site avec ${AI_ASSISTANT_NAME}`);
        router.push(`/projects/${projectId}/editor?hermes=1`);
      }
    } catch (err) {
      const message = errorMessage(err, "Vos réponses n'ont pas été enregistrées. Réessayez.");
      if (err instanceof ApiError && err.status === 404) {
        leaveClosedSession(message);
        return;
      }
      setPhase("variants");
      setStepError(message);
    }
  };

  const handleBack = () => {
    setStepError(null);
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    } else if (phase === "dynamic") {
      setPhase("base");
      setCurrentStep(baseStepCount - 1);
    }
  };

  const resumedNotice = resumed && (
    <div className={styles.resumedNotice} role="status">
      <p>Vos réponses précédentes sont toujours là.</p>
      <button type="button" onClick={handleRestart}>
        Tout effacer et recommencer
      </button>
    </div>
  );

  const stepErrorBanner = stepError && (
    <div className={styles.errorBanner} role="alert">
      <p>{stepError}</p>
    </div>
  );

  const renderQuestionInput = (question: OnboardingQuestion) => {
    switch (question.type) {
      case "choice":
        return (
          <>
            <div className={styles.choiceGrid}>
              {question.options?.map((opt) => {
                const active = answers[question.id] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`${styles.choiceCard} ${active ? styles.choiceCardActive : ""}`}
                    onClick={() => setAnswer(question.id, opt.value)}
                  >
                    {opt.emoji && <span className={styles.emoji}>{opt.emoji}</span>}
                    <span className={styles.choiceLabel}>{opt.label}</span>
                    {opt.description && (
                      <span className={styles.choiceDesc}>{opt.description}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className={styles.otherInputWrap}>{renderOtherInput(question)}</div>
          </>
        );

      case "multiselect":
        return (
          <>
            <div className={styles.chipsContainer}>
              {question.options?.map((opt) => {
                const currentVal = (answers[question.id] as string[]) || [];
                const active = currentVal.includes(opt.value);
                const toggleOption = () => {
                  if (active) {
                    setAnswer(question.id, currentVal.filter((v) => v !== opt.value));
                  } else {
                    setAnswer(question.id, [...currentVal, opt.value]);
                  }
                };
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`${styles.chip} ${active ? styles.chipActive : ""}`}
                    onClick={toggleOption}
                  >
                    {opt.emoji && <span>{opt.emoji}</span>}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <div className={styles.otherInputWrap}>{renderOtherInput(question)}</div>
          </>
        );

      case "textarea":
        return (
          <textarea
            className={styles.textarea}
            value={(answers[question.id] as string) || ""}
            onChange={(e) => setAnswer(question.id, e.target.value)}
            placeholder={question.placeholder || "Saisissez votre réponse ici..."}
            maxLength={question.max_length}
          />
        );

      case "scale":
        return (
          <div className={styles.scaleContainer}>
            {[1, 2, 3, 4, 5].map((val) => {
              const active = answers[question.id] === val;
              return (
                <button
                  key={val}
                  type="button"
                  className={`${styles.scaleButton} ${active ? styles.scaleButtonActive : ""}`}
                  onClick={() => setAnswer(question.id, val)}
                >
                  {val}
                </button>
              );
            })}
          </div>
        );

      case "text":
      case "url":
      case "color":
      default:
        if (question.id === "website_url") {
          return (
            <>
              <Input
                type="url"
                value={(answers[question.id] as string) || ""}
                onChange={(e) => {
                  const value = e.target.value;
                  // Nouvelle adresse : l'ancien import ne correspond plus
                  setAnswers((prev) => {
                    const next: Record<string, unknown> = { ...prev, website_url: value };
                    delete next.site_import;
                    return next;
                  });
                }}
                placeholder={question.placeholder || "https://monsite.fr"}
              />
              <SiteImportPanel
                url={String(answers.website_url ?? "")}
                answers={answers}
                onApply={(next, filled) => {
                  setAnswers(next);
                  setPrefilled(new Set(filled));
                }}
              />
            </>
          );
        }
        return (
          <Input
            type={
              question.type === "url"
                ? "url"
                : question.type === "color"
                  ? "color"
                  : "text"
            }
            value={(answers[question.id] as string) || ""}
            onChange={(e) => setAnswer(question.id, e.target.value)}
            placeholder={question.placeholder || "Réponse..."}
          />
        );
    }
  };

  const phaseBadge =
    phase === "base"
      ? "Étape 1 · Votre activité"
      : phase === "dynamic"
        ? "Étape 2 · Vos préférences"
        : undefined;

  if (phase === "welcome") {
    return (
      <OnboardingShell badge="Nouveau projet">
        <div className={styles.welcomeLayout} data-testid="onboarding-welcome">
          <aside className={styles.welcomeAside}>
            <div className={styles.welcomeEyebrow}>
              <span className={styles.welcomeEyebrowDot} />
              Assistant {AI_ASSISTANT_NAME}
            </div>
            <h1 className={styles.welcomeHeading}>
              Construisons
              <span className={styles.welcomeAccent}> votre site idéal</span>
            </h1>
            <p className={styles.welcomeLead}>
              Répondez à quelques questions : vous obtenez un site complet, à votre
              image, que vous pouvez modifier quand vous voulez.
            </p>
            <ol className={styles.welcomeSteps}>
              {WELCOME_STEPS.map((step) => (
                <li key={step.num} className={styles.welcomeStep}>
                  <span className={styles.welcomeStepNum}>{step.num}</span>
                  <p className={styles.welcomeStepText}>
                    <strong>{step.title}</strong>
                    {step.desc}
                  </p>
                </li>
              ))}
            </ol>
          </aside>

          <div className={styles.wizardCard}>
            <div className={styles.welcomeCard}>
              <div className={styles.welcomeIconWrap}>
                <Icon icon={Sparkles} size="lg" />
              </div>
              <h2 className={styles.title}>Prêt à commencer ?</h2>
              <p className={styles.subtitleSpaced}>
                {AI_ASSISTANT_NAME} vous pose quelques questions pour créer un
                site sur mesure, adapté à votre activité.
              </p>
              {startError && (
                <div className={styles.errorBanner} role="alert">
                  <p>{startError}</p>
                  {sitesLimitReached && <Link href="/dashboard">Voir mes sites</Link>}
                </div>
              )}
              <Button onClick={handleStart} isLoading={startOnboarding.isPending} fullWidth>
                C&apos;est parti !
              </Button>
              <button
                type="button"
                className={styles.skipLink}
                onClick={handleSkipToHermes}
                disabled={startOnboarding.isPending}
              >
                Commencer sans répondre aux questions
              </button>
            </div>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  if (phase === "thinking") {
    return (
      <OnboardingShell badge="Analyse en cours">
        <div className={styles.thinkingCard}>
          <LoadingProgress
            percent={35}
            message={`${AI_ASSISTANT_NAME} analyse vos objectifs…`}
            completedSteps={["Réponses enregistrées"]}
            remainingSteps={[
              "Questions personnalisées",
              "Préparation de votre site",
            ]}
          />
          <h2 className={styles.thinkingTitle}>Réponses enregistrées</h2>
          <p className={styles.thinkingSubtitle}>
            {AI_ASSISTANT_NAME} analyse vos objectifs pour préparer des questions
            d&apos;approfondissement sur mesure…
          </p>
        </div>
      </OnboardingShell>
    );
  }

  if (phase === "variants") {
    const preferred =
      Array.isArray(answers.style_vibe) && typeof answers.style_vibe[0] === "string"
        ? answers.style_vibe[0]
        : typeof answers.style_vibe === "string"
          ? answers.style_vibe
          : undefined;

    return (
      <OnboardingShell badge="Design">
        <div className={`${styles.wizardCard} ${styles.wizardCardWide}`}>
          <div className={styles.titleArea}>
            <span className={styles.phaseTag}>Choix esthétique</span>
            <h2 className={styles.title}>Deux directions pour votre site</h2>
            <p className={styles.subtitle}>
              Sélectionnez l&apos;ambiance — vous pourrez peaufiner ensuite dans le Studio.
            </p>
          </div>
          {resumedNotice}
          {stepErrorBanner}
          <DesignVariantsPicker
            preferredStyle={preferred}
            value={selectedStyle}
            onChange={setSelectedStyle}
          />
          <div className={styles.footerActions}>
            <Button
              variant="secondary"
              onClick={() => {
                setStepError(null);
                setResumed(false);
                setPhase(dynamicQuestions.length > 0 ? "dynamic" : "base");
              }}
            >
              <Icon icon={ChevronLeft} size="sm" />
              Retour
            </Button>
            <Button
              onClick={() => void handleFinalize(answers)}
              disabled={!selectedStyle}
            >
              Continuer
              <Icon icon={ChevronRight} size="sm" />
            </Button>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  if (phase === "generating") {
    const generatingPercent = Math.min(
      95,
      Math.round((fakeStatusIndex / Math.max(statusMessages.length - 1, 1)) * 100),
    );
    const completedGenSteps = generationSteps.filter(
      (_, idx) => fakeStatusIndex >= (idx + 1) * 2,
    );
    const remainingGenSteps = generationSteps.filter(
      (_, idx) => fakeStatusIndex < (idx + 1) * 2,
    );

    return (
      <OnboardingShell showBack={false}>
        <div className={styles.overlay}>
          <div className={styles.overlayGlow} aria-hidden />
          <div className={styles.overlayContent}>
            <LoadingProgress
              percent={generatingPercent}
              message={statusMessages[fakeStatusIndex]}
              completedSteps={completedGenSteps}
              remainingSteps={remainingGenSteps}
            />
            <div className={styles.aiStatus}>
              <h2 className={styles.aiTitle}>
                {isStudioEnabled() ? "Préparation de votre Studio" : "Création de votre site"}
              </h2>
            </div>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  const totalQuestions = steps.length;
  const progressPercent = ((currentStep + 1) / totalQuestions) * 100;
  const backDisabled = currentStep === 0 && phase === "base";

  return (
    <OnboardingShell badge={phaseBadge}>
      <div className={`${styles.wizardCard} ${styles.wizardCardWide}`}>
        <div className={styles.header}>
          <div className={styles.progressBarContainer}>
            <div className={styles.progressBar} style={{ width: `${progressPercent}%` }} />
          </div>
          <span className={styles.stepNumber}>
            {currentStep + 1} / {totalQuestions}
          </span>
        </div>

        <div className={styles.titleArea}>
          {phase === "dynamic" && (
            <span className={styles.phaseTag}>Question personnalisée</span>
          )}
          <h2 className={styles.title}>
            {step?.title}
            {step && !step.grouped && prefilledBadge(step.questions[0].id)}
          </h2>
          {step?.subtitle && <p className={styles.subtitle}>{step.subtitle}</p>}
        </div>

        <div className={styles.questionBody}>
          {resumedNotice}
          {stepErrorBanner}
          {step?.grouped ? (
            <div className={styles.groupFields}>
              {stepQuestions.map((q) => (
                <div key={q.id} className={styles.groupField}>
                  <label className={styles.groupLabel}>
                    {q.question}
                    {prefilledBadge(q.id)}
                  </label>
                  {q.subtitle && <p className={styles.groupHint}>{q.subtitle}</p>}
                  {renderQuestionInput(q)}
                </div>
              ))}
            </div>
          ) : (
            stepQuestions[0] && renderQuestionInput(stepQuestions[0])
          )}
        </div>

        <div className={styles.footerActions}>
          <button
            type="button"
            onClick={handleBack}
            disabled={backDisabled}
            className={`${styles.navBtn} ${backDisabled ? styles.navBtnDisabled : ""}`}
          >
            <Icon icon={ChevronLeft} size="sm" className={styles.navBtnIcon} />
            Retour
          </button>

          <Button
            onClick={handleNext}
            disabled={!isCurrentStepValid()}
            isLoading={submitBase.isPending || submitDynamic.isPending || generateSite.isPending}
          >
            {currentStep === totalQuestions - 1
              ? phase === "base"
                ? "Continuer"
                : "Créer mon site"
              : "Suivant"}
            {currentStep < totalQuestions - 1 && (
              <Icon icon={ChevronRight} size="sm" className={styles.btnIconRight} />
            )}
          </Button>
        </div>
      </div>
    </OnboardingShell>
  );
};
