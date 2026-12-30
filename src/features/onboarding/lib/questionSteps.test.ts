import { describe, expect, it } from "vitest";
import { buildQuestionSteps } from "./questionSteps";
import type { OnboardingQuestion } from "../services/onboardingApi";

const contact = { id: "contact", title: "Vos coordonnées" };
const q = (id: string, group?: typeof contact): OnboardingQuestion => ({
  id,
  question: `Question ${id}`,
  type: "text",
  required: false,
  group,
});

describe("buildQuestionSteps", () => {
  it("regroupe les questions consécutives d'un même groupe", () => {
    const steps = buildQuestionSteps([
      q("location"),
      q("contact_phone", contact),
      q("contact_email", contact),
      q("address", contact),
      q("target_audience"),
    ]);
    expect(steps.map((s) => s.key)).toEqual(["location", "contact", "target_audience"]);
    expect(steps[1].title).toBe("Vos coordonnées");
    expect(steps[1].questions.map((x) => x.id)).toEqual(["contact_phone", "contact_email", "address"]);
    expect(steps[0]).toMatchObject({ title: "Question location", grouped: false });
  });

  it("ne fusionne pas deux groupes séparés par une autre question", () => {
    const steps = buildQuestionSteps([q("a", contact), q("b"), q("c", contact)]);
    expect(steps).toHaveLength(3);
  });
});
