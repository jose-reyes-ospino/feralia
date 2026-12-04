import { describe, expect, it } from "vitest";
import { cityName } from "./cities";
import { moonIndex } from "./game";
import { DICTS, fromAcceptLanguage, LOCALES } from "./i18n";

describe("i18n", () => {
  it("picks the first supported browser language", () => {
    expect(fromAcceptLanguage("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");
    expect(fromAcceptLanguage("fr-FR,es;q=0.8")).toBe("es");
    expect(fromAcceptLanguage("de-DE")).toBe("en");
    expect(fromAcceptLanguage(null)).toBe("en");
  });

  it("every language has 8 moon names and every error", () => {
    for (const l of LOCALES) {
      expect(DICTS[l].moon).toHaveLength(8);
      expect(Object.keys(DICTS[l].err).sort()).toEqual(Object.keys(DICTS.en.err).sort());
    }
  });

  it("maps moon phases to names", () => {
    expect(DICTS.en.moon[moonIndex(0)]).toBe("new moon");
    expect(DICTS.es.moon[moonIndex(0.5)]).toBe("luna llena");
    expect(DICTS.pt.moon[moonIndex(0.99)]).toBe("lua nova");
  });

  it("translates city names", () => {
    expect(cityName("NYC", "en")).toBe("New York");
    expect(cityName("NYC", "es")).toBe("Nueva York");
    expect(cityName("NYC", "pt")).toBe("Nova York");
  });
});
