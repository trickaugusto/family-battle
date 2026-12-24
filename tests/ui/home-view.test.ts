import { describe, expect, it } from "vitest";

import { dishPhotoVisible, homeCta, nowCard, roleLabel, tastingDone, TIMELINE, timelineIndex } from "../../lib/ui/home-view";

describe("roleLabel", () => {
  it("should label roles without gender", () => {
    expect(roleLabel("admin")).toBe("Organizador");
    expect(roleLabel("cook")).toBe("Cozinheiro");
    expect(roleLabel("guest")).toBe("Só come e vota");
  });
});

describe("nowCard", () => {
  it("should not talk about the check-in yet when the draw is closed but the event day has not started", () => {
    const card = nowCard("draw_closed");
    expect(card.title).toBe("Sorteio fechado");
    expect(card.sub).not.toContain("confirmando quem chegou");
    expect(card.sub).toContain("foto");
  });

  it("should tell that the organizer is checking the dishes in during the check-in", () => {
    const card = nowCard("checkin");
    expect(card.title).toBe("Check-in dos pratos");
    expect(card.sub).toContain("confirmando quem chegou");
  });

  it("should point to the TV while the finalists are revealed", () => {
    const card = nowCard("qualif_revealed");
    expect(card.title).toBe("Olha a TV");
    expect(card.sub).toContain("finalistas");
  });

  it("should point to the TV during the grand reveal", () => {
    const card = nowCard("grand_reveal");
    expect(card.title).toBe("Olha a TV");
    expect(card.sub).toContain("campeão");
  });

  it("should show the waiting card in setup", () => {
    const card = nowCard("setup");
    expect(card.title).toBe("Aguardando o sorteio");
    expect(card.sub).toContain("sorteio");
  });

  it("should show the draw card at draw_open", () => {
    expect(nowCard("draw_open").title).toBe("Sorteio aberto");
    expect(nowCard("draw_open").sub).toContain("re-roll");
  });

  it("should drop the 'sorteie' call once the cook already drew both", () => {
    const card = nowCard("draw_open", true);
    expect(card.title).toBe("Sorteio feito");
    expect(card.sub).not.toContain("re-roll");
  });

  it("should show the day-phase cards", () => {
    expect(nowCard("tasting").title).toBe("Prove e dê notas");
    expect(nowCard("qualif_betting").title).toBe("Apostas abertas");
    expect(nowCard("final_voting").title).toBe("A final começou");
  });

  it("should show the auction and closing cards", () => {
    expect(nowCard("auction")).toEqual({
      title: "Leilão rolando",
      sub: "Presentes mistério no martelo. Bora dar lance!",
      tone: "lime",
    });
    expect(nowCard("closed")).toEqual({ title: "Evento encerrado", sub: "Obrigado por jogar!", tone: "light" });
  });

  it("should show 'você está na final' for a finalist in final_voting", () => {
    const card = nowCard("final_voting", false, true);
    expect(card.title).toBe("Você está na final");
    expect(card.sub).not.toContain("Vote");
  });

  it("should show 'você está na final' for a finalist in final_betting", () => {
    const card = nowCard("final_betting", false, true);
    expect(card.title).toBe("Você está na final");
    expect(card.sub).not.toContain("Aposte");
  });

  it("should keep the generic final card for a non-finalist", () => {
    expect(nowCard("final_voting").title).toBe("A final começou");
  });
});

describe("homeCta", () => {
  it("should link each day phase to its screen", () => {
    expect(homeCta("tasting")).toEqual({ label: "Responder", href: "degustacao" });
    expect(homeCta("qualif_betting")).toEqual({ label: "Apostar", href: "apostas" });
    expect(homeCta("final_voting")).toEqual({ label: "Ir pra final", href: "final" });
    expect(homeCta("final_betting")).toEqual({ label: "Apostar", href: "apostas" });
  });

  it("should send everyone to the auction and then to their gifts", () => {
    expect(homeCta("auction")).toEqual({ label: "Ir pro leilão", href: "leilao" });
    expect(homeCta("closed")).toEqual({ label: "Meus presentes", href: "vitrine" });
  });

  it("should give no CTA in a reveal phase", () => {
    expect(homeCta("qualif_revealed")).toBeNull();
    expect(homeCta("grand_reveal")).toBeNull();
  });

  it("should give no spectator CTA to a finalist in the final phases", () => {
    expect(homeCta("final_voting", true)).toBeNull();
    expect(homeCta("final_betting", true)).toBeNull();
    expect(homeCta("final_voting")).toEqual({ label: "Ir pra final", href: "final" });
  });
});

describe("tastingDone", () => {
  const complete = { tasty: 4, looks: 3, creative: 5, faithful: 2, ingredientGuess: 1 };

  it("should be false when there are no dishes to rate", () => {
    expect(tastingDone([], [])).toBe(false);
  });

  it("should be false when some dish has no saved rating", () => {
    const dishes = [{ dishId: "a" }, { dishId: "b" }];
    const ratings = [{ dishId: "a", ...complete }];
    expect(tastingDone(dishes, ratings)).toBe(false);
  });

  it("should be false when a saved rating has a zero score", () => {
    const dishes = [{ dishId: "a" }];
    const ratings = [{ dishId: "a", ...complete, guess: undefined, ingredientGuess: 0 }];
    expect(tastingDone(dishes, ratings)).toBe(false);
  });

  it("should be true when every dish has a complete saved rating", () => {
    const dishes = [{ dishId: "a" }, { dishId: "b" }];
    const ratings = [
      { dishId: "a", ...complete },
      { dishId: "b", ...complete },
    ];
    expect(tastingDone(dishes, ratings)).toBe(true);
  });
});

describe("timelineIndex", () => {
  it("should map each phase to its timeline step", () => {
    expect(timelineIndex("setup")).toBe(-1);
    expect(timelineIndex("draw_open")).toBe(0);
    expect(timelineIndex("checkin")).toBe(1);
    expect(timelineIndex("tasting")).toBe(2);
    expect(timelineIndex("auction")).toBe(TIMELINE.length - 1);
  });

  it("should have 8 timeline labels", () => {
    expect(TIMELINE).toHaveLength(8);
  });
});

describe("dishPhotoVisible", () => {
  it("should show the dish photo card before the auction", () => {
    expect(dishPhotoVisible("tasting")).toBe(true);
    expect(dishPhotoVisible("grand_reveal")).toBe(true);
  });

  it("should hide the dish photo card from the auction on", () => {
    expect(dishPhotoVisible("auction")).toBe(false);
    expect(dishPhotoVisible("closed")).toBe(false);
  });
});
